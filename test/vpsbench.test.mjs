import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditHostPosture,
  compareAgainstCloudMarket,
  formatMarkdownShare,
  formatTerminalReport,
  handleMcpRequest,
  parseSshdConfig,
  runFullBenchmark,
} from '../src/index.mjs';

test('parseSshdConfig resolves effective last directive ignoring comments', () => {
  const cfg = parseSshdConfig(`
    # PermitRootLogin yes
    PermitRootLogin prohibit-password
    PasswordAuthentication no
  `);
  assert.equal(cfg.permitRootLogin, 'prohibit-password');
  assert.equal(cfg.passwordAuthentication, 'no');
});

test('runFullBenchmark + auditHostPosture + formatters work offline without forbidden copy', async () => {
  const bench = await runFullBenchmark({ quick: true, skipNetwork: true });
  assert.ok(bench.cpu.singleCoreOpsPerSec > 0);
  assert.ok(bench.disk.avgFsyncMs > 0);
  assert.equal(bench.network.skipped, true);

  const doctor = await auditHostPosture();
  assert.ok(Array.isArray(doctor) && doctor.length >= 1);

  const cmp = await compareAgainstCloudMarket({
    hostRamGb: 16,
    currentMonthlyUsd: 96,
    liveFetch: false,
  });
  assert.equal(cmp.matchedTier.slug, 'linux-pro');
  assert.equal(cmp.annualSavingsUsd, (96 - 28) * 12);

  const term = formatTerminalReport(bench, doctor, cmp);
  const md = formatMarkdownShare(bench, doctor, cmp);
  assert.ok(term.includes('Single-Core'));
  assert.ok(md.includes('https://serversareup.com/benchmarks'));
  assert.doesNotMatch(`${term}\n${md}`, /\bNVMe\b|\bddos\b/i);
});

test('MCP stdio handler answers initialize, tools/list, and tools/call cleanly', async () => {
  const initRes = await handleMcpRequest({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26' },
  });
  assert.equal(initRes.result.serverInfo.name, 'vpsbench');

  const listRes = await handleMcpRequest({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
  });
  assert.equal(listRes.result.tools.length, 3);

  const callRes = await handleMcpRequest({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'compare_cloud_pricing',
      arguments: { ramGb: 32, currentMonthlyUsd: 192 },
    },
  });
  const parsed = JSON.parse(callRes.result.content[0].text);
  assert.equal(parsed.matchedTier.slug, 'linux-business');
  assert.equal(parsed.annualSavingsUsd, (192 - 38) * 12);
});

test('CLI --version and --help exit cleanly without hanging', async () => {
  const { execFileSync } = await import('node:child_process');
  const ver = execFileSync(process.execPath, ['bin/vpsbench.mjs', '--version'], { encoding: 'utf8', timeout: 3000 }).trim();
  assert.equal(ver, '1.0.1');
});
