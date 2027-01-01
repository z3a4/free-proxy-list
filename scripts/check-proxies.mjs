import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"
import pkgSocks from "socks-proxy-agent"
import { fetch as undiciFetch, ProxyAgent } from "undici"
const { SocksProxyAgent } = pkgSocks

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, "..")

// ---- config ----
// One request per proxy: works or not. The same response also gives latency and
// (for HTTP/HTTPS proxies) the forwarded headers used for the anonymity filter.
const TIMEOUT_MS = 5000
const CONCURRENCY = 500
const FAST_THRESHOLD_MS = 1000
const TARGET_HTTP = "http://httpbin.org/headers"
const TARGET_HTTPS = "https://httpbin.org/headers"

const PROTOCOL_FILES = {
  HTTP: "http-proxies.txt",
  HTTPS: "https-proxies.txt",
  SOCKS4: "socks4-proxies.txt",
  SOCKS5: "socks5-proxies.txt",
}

// ---- helpers ----
function ensureDir(p) {
  if (!existsSync(p)) mkdirSync(p, { recursive: true })
}

function loadProxies() {
  const entries = []
  for (const [protocol, file] of Object.entries(PROTOCOL_FILES)) {
    // new location proxies/unchecked/ + fallback to root for transition
    const uncheckedPath = join(ROOT, "proxies", "unchecked", file)
    const path = existsSync(uncheckedPath) ? uncheckedPath : join(ROOT, file)
    if (!existsSync(path)) continue
    const text = readFileSync(path, "utf-8")
    const lines = text.split("\n").map(s => s.trim()).filter(Boolean)
    for (const line of lines) {
      const [host, portStr] = line.split(":")
      if (!host || !portStr) continue
      const port = Number(portStr)
      if (!port) continue
      entries.push({ proxy: line, host, port, protocol })
    }
  }
  // dedup by proxy|protocol
  const seen = new Set()
  const uniq = []
  for (const e of entries) {
    const key = `${e.proxy}|${e.protocol}`
    if (!seen.has(key)) { seen.add(key); uniq.push(e) }
  }
  return uniq
}

function getDispatcher(proxy, protocol) {
  const p = protocol.toLowerCase()
  if (p === "socks4") return new SocksProxyAgent(`socks4://${proxy}`)
  if (p === "socks5") return new SocksProxyAgent(`socks5://${proxy}`)
  // HTTP/HTTPS use undici ProxyAgent (handles CONNECT for https)
  return new ProxyAgent(`http://${proxy}`)
}

async function fetchViaProxy(url, proxy, protocol, timeoutMs) {
  const dispatcher = getDispatcher(proxy, protocol)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let hardTimer
  const start = Date.now()
  try {
    // race against hard timeout in case dispatcher hangs and doesn't respect abort
    const fetchPromise = undiciFetch(url, {
      dispatcher,
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ProxyHealthCheck/1.0)" },
    })
    const timeoutPromise = new Promise((_, reject) => {
      hardTimer = setTimeout(() => reject(new Error("hard timeout")), timeoutMs + 500)
    })
    const res = await Promise.race([fetchPromise, timeoutPromise])
    const latencyMs = Date.now() - start
    if (!res.ok) return { ok: false, latencyMs, status: res.status }
    const text = await res.text()
    if (!text || text.length < 2) return { ok: false, latencyMs, status: 0 }
    return { ok: true, latencyMs, status: res.status, body: text }
  } catch (e) {
    return { ok: false, latencyMs: Date.now() - start, error: e.message }
  } finally {
    clearTimeout(timer)
    clearTimeout(hardTimer)
    // don't await close forever — fire and forget with timeout
    try {
      if (dispatcher.close) {
        const p = dispatcher.close()
        if (p && p.catch) p.catch(() => {})
        // also set a 1s cap
        setTimeout(() => { try { if (dispatcher.destroy) dispatcher.destroy() } catch {} }, 1000).unref?.()
      }
    } catch {}
  }
}

function anonymityFromHeaders(body) {
  const lower = (body || "").toLowerCase()
  if (/"via"\s*:|"x-forwarded-for"\s*:|"x-real-ip"\s*:|"proxy-connection"\s*:/.test(lower)) {
    return "anonymous"
  }
  return "elite"
}

async function checkOne(entry) {
  const { proxy, host, port, protocol } = entry
  const target = protocol === "HTTPS" ? TARGET_HTTPS : TARGET_HTTP
  const r = await fetchViaProxy(target, proxy, protocol, TIMEOUT_MS)
  if (!r.ok) return { ok: false, proxy, protocol, latencyMs: r.latencyMs }
  const anonymity = (protocol === "SOCKS4" || protocol === "SOCKS5") ? "elite" : anonymityFromHeaders(r.body)
  return {
    ok: true,
    proxy,
    host,
    port,
    protocol,
    latencyMs: r.latencyMs,
    anonymity,
    lastChecked: new Date().toISOString(),
  }
}

// simple pool
async function pool(items, concurrency, fn) {
  const results = new Array(items.length)
  let idx = 0
  let done = 0
  async function worker() {
    while (idx < items.length) {
      const cur = idx++
      try { results[cur] = await fn(items[cur], cur) } catch (e) { results[cur] = { ok: false, error: e.message } }
      done++
      if (done % 500 === 0) console.log(`  checked ${done}/${items.length}...`)
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  await Promise.all(workers)
  return results
}

function writeOutputs(healthy) {
  const sorted = [...healthy].sort((a, b) => a.latencyMs - b.latencyMs)

  function writeChecked(baseDir, baseName, items) {
    ensureDir(baseDir)
    const txt = items.map(i => i.proxy).join("\n") + (items.length ? "\n" : "")
    writeFileSync(join(baseDir, `${baseName}.txt`), txt)
    const json = items.map(i => ({
      proxy: i.proxy,
      host: i.host,
      port: i.port,
      protocol: i.protocol.toLowerCase(),
      latencyMs: i.latencyMs,
      anonymity: i.anonymity,
      lastChecked: i.lastChecked,
    }))
    writeFileSync(join(baseDir, `${baseName}.json`), JSON.stringify(json, null, 2))
  }

  // proxies/checked/all/all-proxies.txt|json
  writeChecked(join(ROOT, "proxies", "checked", "all"), "all-proxies", sorted)

  // proxies/checked/protocols/<proto>/*-proxies.txt
  for (const proto of ["HTTP", "HTTPS", "SOCKS4", "SOCKS5"]) {
    const items = sorted.filter(i => i.protocol === proto)
    const fileName = `${proto.toLowerCase()}-proxies`
    writeChecked(join(ROOT, "proxies", "checked", "protocols", proto.toLowerCase()), fileName, items)
  }

  // proxies/checked/latency/fast/fast-proxies.txt
  const fast = sorted.filter(i => i.latencyMs <= FAST_THRESHOLD_MS)
  writeChecked(join(ROOT, "proxies", "checked", "latency", "fast"), "fast-proxies", fast)

  // proxies/checked/anonymity/elite/elite-proxies.txt
  const elite = sorted.filter(i => i.anonymity === "elite")
  writeChecked(join(ROOT, "proxies", "checked", "anonymity", "elite"), "elite-proxies", elite)

  // badges
  ensureDir(join(ROOT, "proxies", "badges"))
  function badge(label, message, color = "brightgreen") {
    return { schemaVersion: 1, label, message: String(message), color }
  }
  writeFileSync(join(ROOT, "proxies", "badges", "total.json"), JSON.stringify(badge("total", healthy.length)))
  for (const proto of ["http", "https", "socks4", "socks5"]) {
    const cnt = sorted.filter(i => i.protocol.toLowerCase() === proto).length
    writeFileSync(join(ROOT, "proxies", "badges", `${proto}.json`), JSON.stringify(badge(proto, cnt)))
  }
  writeFileSync(join(ROOT, "proxies", "badges", "fast.json"), JSON.stringify(badge("fast", fast.length)))
  writeFileSync(join(ROOT, "proxies", "badges", "elite.json"), JSON.stringify(badge("elite", elite.length)))
  writeFileSync(join(ROOT, "proxies", "badges", "updated.json"), JSON.stringify(badge("updated", new Date().toISOString().slice(0, 10))))

  console.log(`\nOutputs (checked):`)
  console.log(`  all: ${sorted.length} (fast: ${fast.length}, elite: ${elite.length})`)
  for (const proto of ["HTTP", "HTTPS", "SOCKS4", "SOCKS5"]) {
    console.log(`  ${proto}: ${sorted.filter(i => i.protocol === proto).length}`)
  }
}

async function main() {
  console.log("Loading proxies...")
  let entries = loadProxies()
  // for local dry-run: CHECK_LIMIT=50 npm run check
  if (process.env.CHECK_LIMIT) {
    const n = parseInt(process.env.CHECK_LIMIT, 10)
    entries = entries.slice(0, n)
    console.log(`CHECK_LIMIT=${n} -> testing ${entries.length} entries`)
  }
  console.log(`Found ${entries.length} proxy|protocol entries`)
  if (entries.length === 0) {
    console.warn("No proxies to check - did fetch-proxies run?")
    return
  }
  console.log(`Checking ${entries.length} proxies (one request each, concurrency=${CONCURRENCY}, timeout=${TIMEOUT_MS}ms)...`)

  const results = await pool(entries, CONCURRENCY, checkOne)
  const healthy = results.filter(r => r && r.ok)

  writeOutputs(healthy)
  console.log(`\nDone. Working: ${healthy.length}/${entries.length} (${Math.round(healthy.length / entries.length * 100)}%)`)

  // Dead proxies can leave sockets behind after the timeout. Flush output and exit
  // right away instead of waiting for the OS to close those sockets.
  await new Promise(resolve => process.stdout.write("", resolve))
  process.exit(0)
}

main().catch(e => { console.error("Fatal:", e); process.exit(1) })
