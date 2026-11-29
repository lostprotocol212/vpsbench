#!/usr/bin/env node
import {
  VERSION,
  auditHostPosture,
  compareAgainstCloudMarket,
  compareBaseline,
  formatBaselineDelta,
  formatMarkdownShare,
  formatTerminalReport,
  generateCompletion,
  loadBaselineFile,
  runFullBenchmark,
  saveBaselineFile,
  shouldUseColor,
  startMcpStdioServer,
} from '../src/index.mjs';

const args = process.argv.slice(2);

function readOpt(flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('-')) return args[idx + 1];
  return undefined;
}

if (args.includes('--version') || args.includes('-v')) {
  console.log(VERSION);
  process.exit(0);
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(`vpsbench v${VERSION} — Zero-dependency VPS benchmark, CPU-steal detector & security doctor

Usage:
  vpsbench [options]
  vpsbench completion <bash|zsh|fish|pwsh>

Options:
  --quick            Fast ~1s benchmark pass
  --json             Emit structured JSON report
  --share            Emit copy-paste Markdown table for Reddit / GitHub / LowEndTalk
  --price <usd>      Compare against your current monthly bill (e.g. --price 48)
  --save <file>      Save JSON report snapshot for future regression comparison
  --baseline <file>  Compare current run against a saved --save baseline JSON file
  --offline          Skip external network latency & live pricing API calls
  --no-color         Disable ANSI colors (also honors NO_COLOR)
  --mcp              Start zero-dependency stdio MCP server
  --version, -v      Print version
  --help, -h         Show help`);
  process.exit(0);
}

if (args[0] === 'completion') {
  if (!args[1]) {
    console.error('Usage: vpsbench completion <bash|zsh|fish|pwsh>');
    process.exit(2);
  }
  try { process.stdout.write(generateCompletion(args[1])); }
  catch (err) { console.error(err.message); process.exit(2); }
  process.exit(0);
}

if (args.includes('--mcp')) {
  startMcpStdioServer();
} else {
  const quick = args.includes('--quick');
  const jsonOut = args.includes('--json');
  const shareOut = args.includes('--share') || args.includes('--markdown');
  const offline = args.includes('--offline');
  const noColor = args.includes('--no-color');
  const priceVal = readOpt('--price');
  const currentMonthlyUsd = priceVal ? Number(priceVal) || null : null;
  const savePath = readOpt('--save');
  const baselinePath = readOpt('--baseline');

  const [bench, doctor] = await Promise.all([
    runFullBenchmark({ quick, skipNetwork: offline }),
    auditHostPosture(),
  ]);
  const comparison = await compareAgainstCloudMarket({
    hostRamGb: bench.memory.totalMemGb,
    currentMonthlyUsd,
    liveFetch: !offline,
  });

  const payload = { version: VERSION, benchmark: bench, doctor, comparison };
  const baselineDiff = baselinePath ? compareBaseline(payload, loadBaselineFile(baselinePath)) : null;
  if (baselineDiff) payload.baselineDiff = baselineDiff;
  if (savePath) saveBaselineFile(savePath, payload);

  if (jsonOut) {
    console.log(JSON.stringify(payload, null, 2));
  } else if (shareOut) {
    console.log(formatMarkdownShare(bench, doctor, comparison));
  } else {
    console.log(formatTerminalReport(bench, doctor, comparison));
    if (baselineDiff) console.log(formatBaselineDelta(baselineDiff, { color: shouldUseColor({ noColor }) }));
  }
}
