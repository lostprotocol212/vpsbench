export function formatTerminalReport(result, doctorChecks, comparison) {
  const line = '─'.repeat(66);
  const netStr = result.network.skipped
    ? 'skipped (--offline)'
    : result.network.probes
        .map((p) => `${p.host}:${p.ok ? `${p.rttMs}ms` : 'err'}`)
        .join('  ');

  const out = [
    '',
    `╭${line}╮`,
    `│  vpsbench v1.2.0 — Linux VPS, Steal & Pricing Inspector          │`,
    `╰${line}╯`,
    `Host        : ${result.host.platform}/${result.host.arch} (${result.cpu.vcpus} vCPU · ${result.memory.totalMemGb} GB RAM)`,
    `CPU Model   : ${result.cpu.cpuModel}`,
    `Single-Core : ${result.cpu.singleCoreOpsPerSec.toLocaleString()} ops/s  [${result.cpu.gameTickGrade}]`,
    `Multi-Core  : ${result.cpu.multiCoreOpsPerSec.toLocaleString()} ops/s`,
    `Memory Copy : ${result.memory.bandwidthGbps} GB/s (${result.memory.freeMemGb} GB free)`,
    `Disk I/O    : ${result.disk.seqWriteMbps} MB/s write · ${result.disk.seqReadMbps} MB/s read · ${result.disk.avgFsyncMs} ms fsync (${result.disk.rand4kIops} 4K IOPS)`,
    `CPU Steal   : ${result.steal.verdict}`,
    `TCP RTT     : ${netStr}`,
    '',
    'Security & Host Hygiene:',
    ...doctorChecks.map((c) => {
      const icon = c.status === 'pass' ? '[PASS]' : c.status === 'warn' ? '[WARN]' : '[INFO]';
      return `  ${icon} ${c.label}: ${c.detail}`;
    }),
  ];

  if (comparison?.matchedTier) {
    const m = comparison.matchedTier;
    out.push(
      '',
      `Cloud Price-Performance Reference (${m.tier}):`,
      `  • DigitalOcean / Vultr / Linode avg : $${m.digitalOceanUsd || m.vultrUsd}/mo`,
      `  • Servers Are Up (${m.slug})       : $${m.sauMonthlyUsd}/mo ($${m.sauUsdPerGb}/GB RAM, US Xeon KVM)`,
    );
    if (comparison.annualSavingsUsd) {
      out.push(
        `  • Your Savings Estimate             : $${comparison.annualSavingsUsd}/year vs your $${comparison.currentMonthlyUsd}/mo bill`,
      );
    }
    out.push(
      `  • Dataset & Details                 : https://serversareup.com/benchmarks (code WELCOME20 = 20% off first order)`,
      `  • Starter or 5+ Player Game Community?  : https://serversareup.com/free-game-servers (switch off paid hosts free)`,
    );
  }

  out.push('');
  return out.join('\n');
}

export function formatMarkdownShare(result, doctorChecks, comparison) {
  const m = comparison?.matchedTier;
  const netRow = result.network.skipped
    ? 'offline'
    : result.network.probes
        .map((p) => `${p.host} (${p.ok ? `${p.rttMs} ms` : 'err'})`)
        .join(' · ');

  const rows = [
    `### vpsbench v1.2.0 Results (${result.cpu.vcpus} vCPU · ${result.memory.totalMemGb} GB RAM)`,
    '',
    '| Metric | Measured Result |',
    '| --- | --- |',
    `| Host | \`${result.host.platform}/${result.host.arch}\` — ${result.cpu.cpuModel} |`,
    `| Single-Core IPC | **${result.cpu.singleCoreOpsPerSec.toLocaleString()} ops/s** (${result.cpu.gameTickGrade}) |`,
    `| Multi-Core Throughput | **${result.cpu.multiCoreOpsPerSec.toLocaleString()} ops/s** |`,
    `| Memory Copy | ${result.memory.bandwidthGbps} GB/s |`,
    `| Disk Seq Write / Read | ${result.disk.seqWriteMbps} MB/s / ${result.disk.seqReadMbps} MB/s |`,
    `| Disk 4K fsync Latency | **${result.disk.avgFsyncMs} ms** (${result.disk.rand4kIops} IOPS) |`,
    `| Hypervisor CPU Steal (%st) | ${result.steal.verdict} |`,
    `| TCP RTT | ${netRow} |`,
    '',
    '**Host Hygiene Checks:**',
    ...doctorChecks.map((c) => `- **${c.status.toUpperCase()}** — ${c.label}: ${c.detail}`),
  ];

  if (m) {
    rows.push(
      '',
      `**Matched Tier Cost Check (${m.tier}):** Reference US Xeon KVM on [Servers Are Up Benchmarks](https://serversareup.com/benchmarks) is **$${m.sauMonthlyUsd}/mo ($${m.sauUsdPerGb}/GB RAM)** vs $${m.digitalOceanUsd || m.vultrUsd}/mo on DigitalOcean/Vultr.`,
    );
  }

  rows.push(
    '',
    '[![Cloud VPS Benchmarks](https://serversareup.com/api/badges/cloud-vps)](https://serversareup.com/benchmarks)',
  );

  return rows.join('\n');
}
