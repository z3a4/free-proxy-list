# Free Proxy List

[![Update Proxies](https://github.com/z3a4/free-proxy-list/actions/workflows/update-proxies.yml/badge.svg)](https://github.com/z3a4/free-proxy-list/actions/workflows/update-proxies.yml)
[![License](https://img.shields.io/github/license/z3a4/free-proxy-list)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/z3a4/free-proxy-list)](https://github.com/z3a4/free-proxy-list/commits/main)

Automatically updated free proxy lists from multiple public sources. Lists are health-checked
every 30 minutes and filtered by speed, stability, and anonymity.

## Verified proxies

Health-checked lists. `TXT` contains one `host:port` per line, `JSON` contains full records.

| List | Filter | Count | TXT | JSON |
| --- | --- | --- | --- | --- |
| **All healthy** | healthy only | `773` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/all/all-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/all/all-proxies.json) |
| **HTTP healthy** | HTTP | `702` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/http/http-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/http/http-proxies.json) |
| **HTTPS healthy** | HTTPS | `71` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/https/https-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/https/https-proxies.json) |
| **SOCKS4 healthy** | SOCKS4 | `0` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/socks4/socks4-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/socks4/socks4-proxies.json) |
| **SOCKS5 healthy** | SOCKS5 | `0` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/socks5/socks5-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/protocols/socks5/socks5-proxies.json) |
| **Fast proxies** | `latency <= 1000ms` | `119` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/latency/fast/fast-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/latency/fast/fast-proxies.json) |
| **Stable proxies** | `consecutiveSuccesses >= 2` | `0` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/stability/stable/stable-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/stability/stable/stable-proxies.json) |
| **Elite proxies** | `anonymity == elite` | `287` | [TXT](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/anonymity/elite/elite-proxies.txt) | [JSON](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/anonymity/elite/elite-proxies.json) |

### Quick use

```bash
curl -s https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/checked/all/all-proxies.txt
```

## Raw proxies

Straight from the sources, without health checks.

| Protocol | Download |
| --- | --- |
| HTTP | [http-proxies.txt](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/unchecked/http-proxies.txt) |
| HTTPS | [https-proxies.txt](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/unchecked/https-proxies.txt) |
| SOCKS4 | [socks4-proxies.txt](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/unchecked/socks4-proxies.txt) |
| SOCKS5 | [socks5-proxies.txt](https://raw.githubusercontent.com/z3a4/free-proxy-list/main/proxies/unchecked/socks5-proxies.txt) |

## Notes

For educational purposes only. I do not own or manage any of these proxies. Use them at your
own risk and never send sensitive data through them.

## Credits

Aggregated from these public sources:

- [TheSpeedX/SOCKS-List](https://github.com/TheSpeedX/SOCKS-List)
- [free-proxy-list.net](https://free-proxy-list.net/)
- [ProxyScrape](https://proxyscrape.com/free-proxy-list)
- [ProxyNova](https://www.proxynova.com/proxy-server-list/)
- [ProxyBros](https://proxybros.com/free-proxy-list/)
- [ProxyDB](https://proxydb.net/)
- [spys.one](https://spys.one/en/free-proxy-list/)

All credit goes to the original maintainers of these sources. This project only aggregates and
re-publishes their public lists.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md) and report security issues as described in
[SECURITY.md](SECURITY.md).

Licensed under the [MIT License](LICENSE).
