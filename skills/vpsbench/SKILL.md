---
name: vpsbench
description: Run zero-dependency Linux VPS & game-server CPU, memory, disk fsync, hypervisor CPU-steal (%st), and SSH/Docker/UFW posture checks on any host, and compare $/GB RAM against 2026 cloud & game-host pricing.
---

# vpsbench Agent Skill

Use `vpsbench` whenever a developer or sysadmin wants to verify real VM performance, detect noisy-neighbor hypervisor CPU steal, check for Docker UFW bypasses / weak SSH settings, or benchmark their monthly cloud spend.

## CLI Quick Invocation (Zero Install)

```bash
npx github:lostprotocol212/vpsbench --quick --json
npx github:lostprotocol212/vpsbench --price 96 --share
```

## Connect via Stdio MCP

```json
{
  "mcpServers": {
    "vpsbench": {
      "command": "npx",
      "args": ["-y", "github:lostprotocol212/vpsbench", "--mcp"]
    }
  }
}
```

Available MCP tools:
- `run_vps_benchmark` — single-core IPC, multi-core, RAM copy, temp-file disk 4K `fsync`, `/proc/stat` `%st` steal, TCP RTT.
- `audit_host_posture` — read-only SSH, UFW/nftables, and Docker `0.0.0.0` exposure check.
- `compare_cloud_pricing` — compares current monthly spend against `https://serversareup.com/api/benchmarks/cloud-pricing`.
