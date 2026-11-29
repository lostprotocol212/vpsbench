import readline from 'node:readline';
import { runFullBenchmark } from './bench.mjs';
import { auditHostPosture } from './doctor.mjs';
import { compareAgainstCloudMarket } from './compare.mjs';

const MCP_TOOLS = [
  {
    name: 'run_vps_benchmark',
    description:
      'Run deterministic single-core IPC, multi-core, memory bandwidth, temp-file disk fsync latency, Linux CPU steal (%st), and TCP latency probes on the local machine.',
    inputSchema: {
      type: 'object',
      properties: {
        quick: { type: 'boolean', description: 'Run fast ~1s pass (default true).' },
        skipNetwork: { type: 'boolean', description: 'Skip external TCP latency probes.' },
      },
    },
  },
  {
    name: 'audit_host_posture',
    description:
      'Perform non-destructive read-only checks on memory headroom, SSH PermitRootLogin/PasswordAuthentication config, UFW/nftables status, and Docker 0.0.0.0 UFW-bypass port bindings.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'compare_cloud_pricing',
    description:
      'Compare a monthly cloud/game-server spend against matched-RAM US KVM pricing using the CC-BY-4.0 benchmark dataset (with offline fallback).',
    inputSchema: {
      type: 'object',
      properties: {
        ramGb: { type: 'number', description: 'Target RAM in GB (e.g. 8, 16, 32).' },
        currentMonthlyUsd: { type: 'number', description: 'Current monthly bill in USD.' },
      },
    },
  },
];

export async function handleMcpRequest(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;
  const hasId = id !== undefined && id !== null;

  if (method === 'notifications/initialized' || method === 'initialized') {
    return null;
  }
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'vpsbench', version: '1.2.0' },
      },
    };
  }
  if (method === 'ping') {
    return hasId ? { jsonrpc: '2.0', id, result: {} } : null;
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };
  }
  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments || {};
    let payload;
    if (name === 'run_vps_benchmark') {
      payload = await runFullBenchmark({
        quick: args.quick !== false,
        skipNetwork: Boolean(args.skipNetwork),
      });
    } else if (name === 'audit_host_posture') {
      payload = await auditHostPosture();
    } else if (name === 'compare_cloud_pricing') {
      payload = await compareAgainstCloudMarket({
        hostRamGb: Number(args.ramGb) || 16,
        currentMonthlyUsd: Number(args.currentMonthlyUsd) || null,
        liveFetch: false,
      });
    } else {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${String(name)}` },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      },
    };
  }

  if (!hasId) return null;
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${String(method)}` },
  };
}

export function startMcpStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const res = await handleMcpRequest(msg);
      if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`,
      );
    }
  });
}
