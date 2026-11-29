import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  VERSION,
  auditHostPosture,
  compareAgainstCloudMarket,
  compareBaseline,
  formatBaselineDelta,
  formatMarkdownShare,
  formatTerminalReport,
  generateCompletion,
  handleMcpRequest,
  parseSshdConfig,
  runFullBenchmark,
  saveBaselineFile,
  loadBaselineFile,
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

test('runFullBenchmark + baseline regression delta + formatters work cleanly offline', async () => {
  const bench = await runFullBenchmark({ quick: true, skipNetwork: true });
  assert.ok(bench.cpu.singleCoreOpsPerSec > 0);
  assert.ok(bench.disk.avgFsyncMs > 0);
  assert.equal(bench.network.skipped, true);

  const doctor = await auditHostPosture();
  assert.ok(Array.isArray(doctor) && doctor.length >= 1);

  const cmp = await compareAgainstCloudMarket({ hostRamGb: 16, currentMonthlyUsd: 96, liveFetch: false });
  assert.equal(cmp.matchedTier.slug, 'linux-pro');
  assert.equal(cmp.annualSavingsUsd, (96 - 28) * 12);

  const baseline = {
    cpu: { singleCoreOpsPerSec: bench.cpu.singleCoreOpsPerSec * 2, multiCoreOpsPerSec: bench.cpu.multiCoreOpsPerSec },
    memory: { bandwidthGbps: bench.memory.bandwidthGbps },
    disk: { seqWriteMbps: bench.disk.seqWriteMbps, avgFsyncMs: bench.disk.avgFsyncMs },
  };
  const diff = compareBaseline(bench, baseline);
  assert.equal(diff.singleCore.regression, true);
  assert.equal(diff.anyRegression, true);
  assert.match(formatBaselineDelta(diff, { color: false }), /REGRESSION/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpsbench-base-'));
  try {
    const f = path.join(tmpDir, 'base.json');
    saveBaselineFile(f, { benchmark: bench });
    assert.equal(loadBaselineFile(f).benchmark.cpu.singleCoreOpsPerSec, bench.cpu.singleCoreOpsPerSec);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const term = formatTerminalReport(bench, doctor, cmp);
  const md = formatMarkdownShare(bench, doctor, cmp);
  assert.ok(term.includes('Single-Core'));
  assert.ok(md.includes('https://serversareup.com/benchmarks'));
  assert.doesNotMatch(`${term}\n${md}`, /\bNVMe\b|\bddos\b/i);
});

test('MCP handler, completions, and CLI --version exit cleanly', async () => {
  assert.equal(execFileSync(process.execPath, ['bin/vpsbench.mjs', '--version'], { encoding: 'utf8', timeout: 3000 }).trim(), VERSION);
  assert.match(generateCompletion('bash'), /_vpsbench_completions/);
  const initRes = await handleMcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(initRes.result.serverInfo.version, VERSION);
  assert.equal((await handleMcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).result.tools.length, 3);
});
