import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);

if (!isMainThread && workerData?.kind === 'cpu-worker') {
  const ops = runSingleCoreWorkload(workerData.durationMs);
  parentPort?.postMessage(ops);
}

/**
 * Deterministic mixed integer/crypto/JSON workload reflecting real web APIs,
 * TLS handshakes, and single-threaded game server loops.
 */
export function runSingleCoreWorkload(durationMs = 400) {
  const deadline = performance.now() + Math.max(50, durationMs);
  let iterations = 0;
  let acc = Buffer.from('vpsbench-seed-2026-determinism');
  while (performance.now() < deadline) {
    for (let i = 0; i < 64; i += 1) {
      acc = crypto.createHash('sha256').update(acc).digest();
      const parsed = JSON.parse(`{"tick":${iterations},"hash":"${acc.toString('hex', 0, 8)}"}`);
      acc[0] = (acc[0] + (parsed.tick & 0xff)) & 0xff;
      iterations += 1;
    }
  }
  return iterations;
}

export async function runCpuBenchmark({ quick = false } = {}) {
  const singleMs = quick ? 250 : 600;
  const cpuCount = Math.max(1, os.cpus()?.length || 1);
  const t0 = performance.now();
  const singleOps = runSingleCoreWorkload(singleMs);
  const singleElapsedMs = Math.max(1, performance.now() - t0);
  const singleCoreOpsPerSec = Math.round((singleOps / singleElapsedMs) * 1000);

  let multiCoreOpsPerSec = singleCoreOpsPerSec;
  if (cpuCount > 1) {
    const workerCount = Math.min(cpuCount, 16);
    const multiMs = quick ? 250 : 500;
    const mt0 = performance.now();
    const counts = await Promise.all(
      Array.from({ length: workerCount }, () =>
        new Promise((resolve) => {
          const w = new Worker(__filename, {
            workerData: { kind: 'cpu-worker', durationMs: multiMs },
          });
          let settled = false;
          w.once('message', (val) => {
            settled = true;
            resolve(Number(val) || 0);
          });
          w.once('error', () => {
            if (!settled) resolve(0);
          });
          w.once('exit', () => {
            if (!settled) resolve(0);
          });
        }),
      ),
    );
    const multiElapsedMs = Math.max(1, performance.now() - mt0);
    const totalOps = counts.reduce((a, b) => a + b, 0);
    multiCoreOpsPerSec = Math.round((totalOps / multiElapsedMs) * 1000);
  }

  const gameTickGrade =
    singleCoreOpsPerSec >= 350000
      ? 'A+ (High-tick Minecraft / FiveM / Rust ready)'
      : singleCoreOpsPerSec >= 220000
        ? 'A (Strong single-thread IPC)'
        : singleCoreOpsPerSec >= 130000
          ? 'B (Good for web/containers; watch modded tickrates)'
          : 'C (Legacy or throttled vCPU)';

  return {
    vcpus: cpuCount,
    cpuModel: os.cpus()?.[0]?.model?.trim() || 'Unknown CPU',
    singleCoreOpsPerSec,
    multiCoreOpsPerSec,
    gameTickGrade,
  };
}

export function runMemoryBenchmark({ quick = false } = {}) {
  const chunkMb = quick ? 32 : 64;
  const size = chunkMb * 1024 * 1024;
  const src = Buffer.allocUnsafe(size);
  const dst = Buffer.allocUnsafe(size);
  src.fill(0x5a);
  const passes = quick ? 4 : 8;
  const t0 = performance.now();
  for (let i = 0; i < passes; i += 1) {
    src.copy(dst);
  }
  const elapsedSec = Math.max(0.001, (performance.now() - t0) / 1000);
  const totalGb = (size * passes) / (1024 ** 3);
  return {
    bandwidthGbps: Math.round((totalGb / elapsedSec) * 100) / 100,
    totalMemGb: Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10,
    freeMemGb: Math.round((os.freemem() / (1024 ** 3)) * 10) / 10,
  };
}

export async function runDiskBenchmark({ quick = false } = {}) {
  const tempFile = path.join(os.tmpdir(), `vpsbench-${process.pid}-${Date.now()}.tmp`);
  const seqMb = quick ? 32 : 96;
  const block1M = crypto.randomBytes(1024 * 1024);
  const block4K = crypto.randomBytes(4096);
  const fsyncRounds = quick ? 20 : 45;

  let seqWriteMbps = 0;
  let seqReadMbps = 0;
  let avgFsyncMs = 0;
  let rand4kIops = 0;

  let fh;
  try {
    fh = await fs.open(tempFile, 'w+');
    const w0 = performance.now();
    for (let i = 0; i < seqMb; i += 1) {
      await fh.write(block1M, 0, block1M.length, i * block1M.length);
    }
    await fh.sync();
    const wSec = Math.max(0.001, (performance.now() - w0) / 1000);
    seqWriteMbps = Math.round((seqMb / wSec) * 10) / 10;

    const r0 = performance.now();
    const readBuf = Buffer.allocUnsafe(1024 * 1024);
    for (let i = 0; i < seqMb; i += 1) {
      await fh.read(readBuf, 0, readBuf.length, i * readBuf.length);
    }
    const rSec = Math.max(0.001, (performance.now() - r0) / 1000);
    seqReadMbps = Math.round((seqMb / rSec) * 10) / 10;

    const f0 = performance.now();
    const maxOffset = Math.max(4096, (seqMb - 1) * 1024 * 1024);
    for (let i = 0; i < fsyncRounds; i += 1) {
      const pos = Math.floor(Math.random() * (maxOffset / 4096)) * 4096;
      await fh.write(block4K, 0, block4K.length, pos);
      await fh.sync();
    }
    const fElapsedMs = Math.max(0.1, performance.now() - f0);
    avgFsyncMs = Math.max(0.001, Math.round((fElapsedMs / fsyncRounds) * 1000) / 1000);
    rand4kIops = Math.round((fsyncRounds / (fElapsedMs / 1000)) * 10) / 10;
  } finally {
    await fh?.close().catch(() => {});
    await fs.unlink(tempFile).catch(() => {});
  }

  return {
    seqWriteMbps,
    seqReadMbps,
    avgFsyncMs,
    rand4kIops,
  };
}

function parseProcStatCpuLine(text) {
  const line = text.split('\n').find((l) => l.startsWith('cpu '));
  if (!line) return null;
  const cols = line
    .trim()
    .split(/\s+/)
    .slice(1)
    .map((n) => Number(n) || 0);
  const total = cols.reduce((a, b) => a + b, 0);
  const steal = cols[7] ?? 0;
  return { total, steal };
}

export async function measureCpuStealPercent(sampleMs = 350) {
  if (process.platform !== 'linux') {
    return { supported: false, stealPercent: null, verdict: 'Linux-only (/proc/stat)' };
  }
  try {
    const a = parseProcStatCpuLine(await fs.readFile('/proc/stat', 'utf8'));
    await new Promise((r) => setTimeout(r, sampleMs));
    const b = parseProcStatCpuLine(await fs.readFile('/proc/stat', 'utf8'));
    if (!a || !b || b.total <= a.total) {
      return { supported: false, stealPercent: null, verdict: 'Unavailable' };
    }
    const stealPct = Math.round(((b.steal - a.steal) / (b.total - a.total)) * 10000) / 100;
    const verdict =
      stealPct >= 5
        ? `HIGH OVERSELLING (${stealPct}% hypervisor steal!)`
        : stealPct >= 1.5
          ? `Noticeable contention (${stealPct}% steal)`
          : `Clean (${stealPct}% steal)`;
    return { supported: true, stealPercent: stealPct, verdict };
  } catch {
    return { supported: false, stealPercent: null, verdict: 'Unavailable' };
  }
}

export async function probeTcpLatency(host, port = 443, timeoutMs = 2000) {
  const t0 = performance.now();
  return new Promise((resolve) => {
    const sock = net.createConnection({ host, port });
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve({
        host,
        port,
        ok,
        rttMs: ok ? Math.round((performance.now() - t0) * 10) / 10 : null,
      });
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
  });
}

export async function runNetworkBenchmark({ skipNetwork = false } = {}) {
  if (skipNetwork) return { skipped: true, probes: [] };
  const targets = [
    { host: '1.1.1.1', port: 443 },
    { host: 'github.com', port: 443 },
    { host: 'serversareup.com', port: 443 },
  ];
  const probes = await Promise.all(targets.map((t) => probeTcpLatency(t.host, t.port)));
  return { skipped: false, probes };
}

export async function runFullBenchmark(options = {}) {
  const [cpu, disk, steal, network] = await Promise.all([
    runCpuBenchmark(options),
    runDiskBenchmark(options),
    measureCpuStealPercent(options.quick ? 200 : 400),
    runNetworkBenchmark(options),
  ]);
  const memory = runMemoryBenchmark(options);
  return {
    host: {
      platform: os.platform(),
      arch: os.arch(),
      release: os.release(),
      hostname: os.hostname(),
    },
    cpu,
    memory,
    disk,
    steal,
    network,
    timestamp: new Date().toISOString(),
  };
}
