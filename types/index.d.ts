export declare const VERSION: string;

export interface BenchmarkResult {
  host: { platform: string; arch: string; release: string; hostname: string };
  cpu: { vcpus: number; cpuModel: string; singleCoreOpsPerSec: number; multiCoreOpsPerSec: number; gameTickGrade: string };
  memory: { bandwidthGbps: number; totalMemGb: number; freeMemGb: number };
  disk: { seqWriteMbps: number; seqReadMbps: number; avgFsyncMs: number; rand4kIops: number };
  steal: { supported: boolean; stealPercent: number | null; verdict: string };
  network: { skipped: boolean; probes: Array<{ host: string; port: number; ok: boolean; rttMs: number | null }> };
  timestamp: string;
}

export interface DoctorCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'info';
  detail: string;
}

export interface BaselineDiff {
  singleCore: { current: number; baseline: number; deltaPct: number; regression: boolean };
  multiCore: { current: number; baseline: number; deltaPct: number; regression: boolean };
  memoryBandwidth: { current: number; baseline: number; deltaPct: number; regression: boolean };
  seqWrite: { current: number; baseline: number; deltaPct: number; regression: boolean };
  fsyncLatency: { current: number; baseline: number; deltaPct: number; regression: boolean };
  anyRegression: boolean;
}

export declare function runFullBenchmark(options?: { quick?: boolean; skipNetwork?: boolean }): Promise<BenchmarkResult>;
export declare function auditHostPosture(): Promise<DoctorCheck[]>;
export declare function parseSshdConfig(raw: string): { permitRootLogin: string; passwordAuthentication: string };
export declare function compareAgainstCloudMarket(opts?: { hostRamGb?: number; currentMonthlyUsd?: number | null; liveFetch?: boolean }): Promise<Record<string, unknown>>;
export declare function compareBaseline(current: BenchmarkResult | { benchmark: BenchmarkResult }, baseline: BenchmarkResult | { benchmark: BenchmarkResult }): BaselineDiff;
export declare function formatBaselineDelta(diff: BaselineDiff, opts?: { color?: boolean }): string;
export declare function formatTerminalReport(bench: BenchmarkResult, doctor: DoctorCheck[], cmp?: Record<string, unknown>): string;
export declare function formatMarkdownShare(bench: BenchmarkResult, doctor: DoctorCheck[], cmp?: Record<string, unknown>): string;
export declare function handleMcpRequest(msg: unknown): Promise<Record<string, unknown> | null>;
export declare function startMcpStdioServer(): void;
export declare function generateCompletion(shell: 'bash' | 'zsh' | 'fish' | 'pwsh'): string;
