#!/usr/bin/env node
import { runFullBenchmark } from '../src/bench.mjs';
import { auditHostPosture } from '../src/doctor.mjs';
import { compareAgainstCloudMarket } from '../src/compare.mjs';
import { formatMarkdownShare, formatTerminalReport } from '../src/format.mjs';
import { startMcpStdioServer } from '../src/mcp.mjs';

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`vpsbench v1.0.1 — Zero-dependency Linux VPS, CPU-steal & security benchmark

Usage:
  vpsbench [options]

Options:
  --quick            Fast ~1s benchmark pass
  --json             Emit structured JSON report
  --share            Emit copy-paste Markdown table for Reddit / GitHub / LowEndTalk
  --price <usd>      Compare against your current monthly bill (e.g. --price 48)
  --offline          Skip external network latency & live pricing API calls
  --mcp              Start zero-dependency stdio MCP server for AI coding agents
  --version, -v      Print version
  --help, -h         Show help`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  console.log('1.0.1');
  process.exit(0);
}

if (args.includes('--mcp')) {
  startMcpStdioServer();
} else {
  const quick = args.includes('--quick');
  const jsonOut = args.includes('--json');
  const shareOut = args.includes('--share') || args.includes('--markdown');
  const offline = args.includes('--offline');

  const priceIdx = args.indexOf('--price');
  const currentMonthlyUsd =
    priceIdx !== -1 && args[priceIdx + 1] ? Number(args[priceIdx + 1]) || null : null;

  const [bench, doctor] = await Promise.all([
    runFullBenchmark({ quick, skipNetwork: offline }),
    auditHostPosture(),
  ]);
  const comparison = await compareAgainstCloudMarket({
    hostRamGb: bench.memory.totalMemGb,
    currentMonthlyUsd,
    liveFetch: !offline,
  });

  if (jsonOut) {
    console.log(JSON.stringify({ benchmark: bench, doctor, comparison }, null, 2));
  } else if (shareOut) {
    console.log(formatMarkdownShare(bench, doctor, comparison));
  } else {
    console.log(formatTerminalReport(bench, doctor, comparison));
  }
}
