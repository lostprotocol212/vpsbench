import fs from 'node:fs';
import { createStyler, shouldUseColor } from './ansi.mjs';

function pctDelta(curr, prev, { lowerIsBetter = false } = {}) {
  const c = Number(curr);
  const p = Number(prev);
  if (!Number.isFinite(c) || !Number.isFinite(p) || p === 0) return { current: c, baseline: p, deltaPct: 0, regression: false };
  const rawPct = Math.round(((c - p) / Math.abs(p)) * 1000) / 10;
  const regression = lowerIsBetter ? rawPct >= 25 : rawPct <= -20;
  return { current: c, baseline: p, deltaPct: rawPct, regression };
}

export function compareBaseline(currentWrapper, baselineWrapper) {
  const curr = currentWrapper?.benchmark || currentWrapper;
  const base = baselineWrapper?.benchmark || baselineWrapper;
  const singleCore = pctDelta(curr?.cpu?.singleCoreOpsPerSec, base?.cpu?.singleCoreOpsPerSec);
  const multiCore = pctDelta(curr?.cpu?.multiCoreOpsPerSec, base?.cpu?.multiCoreOpsPerSec);
  const memoryBandwidth = pctDelta(curr?.memory?.bandwidthGbps, base?.memory?.bandwidthGbps);
  const seqWrite = pctDelta(curr?.disk?.seqWriteMbps, base?.disk?.seqWriteMbps);
  const fsyncLatency = pctDelta(curr?.disk?.avgFsyncMs, base?.disk?.avgFsyncMs, { lowerIsBetter: true });
  const anyRegression = [singleCore, multiCore, memoryBandwidth, seqWrite, fsyncLatency].some((m) => m.regression);
  return {
    singleCore,
    multiCore,
    memoryBandwidth,
    seqWrite,
    fsyncLatency,
    anyRegression,
  };
}

export function saveBaselineFile(filePath, payload) {
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
}

export function loadBaselineFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function formatBaselineDelta(diff, { color } = {}) {
  const c = createStyler(color ?? shouldUseColor());
  const fmtRow = (label, item, unit, lowerIsBetter = false) => {
    const sign = item.deltaPct > 0 ? '+' : '';
    const bad = item.regression;
    const good = lowerIsBetter ? item.deltaPct <= -10 : item.deltaPct >= 10;
    const badge = bad ? c.red(sign + item.deltaPct + '% [REGRESSION]') : good ? c.green(sign + item.deltaPct + '%') : c.dim(sign + item.deltaPct + '%');
    return '  • ' + label.padEnd(22) + ': ' + String(item.current) + ' ' + unit + ' (baseline ' + item.baseline + ' ' + unit + ', ' + badge + ')';
  };
  return [
    '',
    c.bold('Baseline Regression Delta:'),
    fmtRow('Single-Core IPC', diff.singleCore, 'ops/s'),
    fmtRow('Multi-Core', diff.multiCore, 'ops/s'),
    fmtRow('Memory Copy', diff.memoryBandwidth, 'GB/s'),
    fmtRow('Disk Seq Write', diff.seqWrite, 'MB/s'),
    fmtRow('Disk 4K fsync', diff.fsyncLatency, 'ms', true),
  ].join('\n');
}
