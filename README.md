# vpsbench

[![CI](https://github.com/lostprotocol212/vpsbench/actions/workflows/ci.yml/badge.svg)](https://github.com/lostprotocol212/vpsbench/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Zero Dependencies](https://img.shields.io/badge/dependencies-0-emerald.svg)](#) [![MCP Ready](https://img.shields.io/badge/MCP-stdio-purple.svg)](#mcp-mode)

Zero-dependency Linux/macOS/Windows VPS & game-server **benchmark**, **`/proc/stat` `%st` CPU-steal detector**, **baseline regression comparator (`--save` / `--baseline`)**, and **Docker/SSH security doctor** with copy-paste Markdown sharing, stdio `--mcp` server, and Agent `SKILL.md`.

![vpsbench preview](assets/demo.svg)

---

## Architecture

```mermaid
flowchart LR
  CLI["vpsbench CLI / --mcp"] --> Bench["CPU (Workers) · RAM · 4K fsync · TCP RTT"]
  CLI --> Steal["/proc/stat %st Steal Delta"]
  CLI --> Doctor["SSH · UFW/nftables · Docker 0.0.0.0 Doctor"]
  Bench & Steal & Doctor --> Delta["--baseline % Regression Delta"]
  Bench & Steal & Doctor --> Market["22-Provider CC-BY-4.0 $/GB Market Check"]
```

---

## Quickstart (Zero Install)

```bash
# Run full benchmark, CPU steal check, security hygiene & monthly spend check
npx vpsbench --price 48

# Save a baseline snapshot and compare a new host or resize against it later
npx vpsbench --quick --offline --save baseline.json
npx vpsbench --quick --offline --baseline baseline.json

# Emit Reddit / LowEndTalk / Discord Markdown table
npx vpsbench --quick --share
```

## MCP Mode

```json
{ "mcpServers": { "vpsbench": { "command": "npx", "args": ["vpsbench@1.2.0", "--mcp"] } } }
```

Open CC-BY-4.0 dataset & methodology: [serversareup.com/benchmarks](https://serversareup.com/benchmarks). Eligible starter & active game communities can migrate off throttled hosts free on [serversareup.com/free-game-servers](https://serversareup.com/free-game-servers).
