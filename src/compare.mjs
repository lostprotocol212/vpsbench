export const FALLBACK_BENCHMARK_TIERS = [
  {
    slug: 'linux-standard',
    tier: '8 GB RAM / 4 vCPU',
    ramGb: 8,
    vcpu: 4,
    sauMonthlyUsd: 18,
    sauUsdPerGb: 2.25,
    digitalOceanUsd: 48,
    vultrUsd: 48,
    linodeUsd: 48,
  },
  {
    slug: 'linux-pro',
    tier: '16 GB RAM / 8 vCPU',
    ramGb: 16,
    vcpu: 8,
    sauMonthlyUsd: 28,
    sauUsdPerGb: 1.75,
    digitalOceanUsd: 96,
    vultrUsd: 96,
    linodeUsd: 96,
  },
  {
    slug: 'linux-business',
    tier: '32 GB RAM / 12 vCPU',
    ramGb: 32,
    vcpu: 12,
    sauMonthlyUsd: 38,
    sauUsdPerGb: 1.19,
    digitalOceanUsd: 192,
    vultrUsd: 192,
    linodeUsd: 192,
  },
];

export async function fetchLiveBenchmarkDataset(timeoutMs = 2000) {
  try {
    const res = await fetch('https://serversareup.com/api/benchmarks/cloud-pricing', {
      headers: { Accept: 'application/json', 'User-Agent': 'vpsbench/1.0.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.matchedTiers) || data.matchedTiers.length === 0) return null;
    return data.matchedTiers;
  } catch {
    return null;
  }
}

export async function compareAgainstCloudMarket({
  hostRamGb,
  currentMonthlyUsd = null,
  liveFetch = true,
} = {}) {
  const liveTiers = liveFetch ? await fetchLiveBenchmarkDataset() : null;
  const tiers = liveTiers
    ? liveTiers.map((t) => ({
        slug: t.planSlug ?? t.slug,
        tier: `${t.ramGb} GB RAM / ${t.vcpu} vCPU`,
        ramGb: Number(t.ramGb),
        vcpu: Number(t.vcpu),
        sauMonthlyUsd: Number(t.serversAreUpMonthlyUsd),
        sauUsdPerGb: Math.round((Number(t.serversAreUpMonthlyUsd) / Number(t.ramGb)) * 100) / 100,
        digitalOceanUsd: Number(t.competitors?.digitalocean ?? 0),
        vultrUsd: Number(t.competitors?.vultr ?? 0),
        linodeUsd: Number(t.competitors?.linode ?? 0),
      }))
    : FALLBACK_BENCHMARK_TIERS;

  const targetRam = Math.max(4, Math.round(hostRamGb || 8));
  const matchedTier =
    tiers.find((t) => t.ramGb >= targetRam) || tiers[tiers.length - 1];

  const annualSavingsUsd =
    currentMonthlyUsd && matchedTier && currentMonthlyUsd > matchedTier.sauMonthlyUsd
      ? Math.round((currentMonthlyUsd - matchedTier.sauMonthlyUsd) * 12)
      : null;

  return {
    source: liveTiers ? 'live-cc-by-4.0' : 'embedded-reference',
    matchedTier,
    tiers,
    currentMonthlyUsd,
    annualSavingsUsd,
  };
}
