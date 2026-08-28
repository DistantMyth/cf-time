export type Verdict = 'AC' | 'WA' | 'TLE' | 'RTE' | 'CE' | 'RUNNING' | 'IDLE' | 'SKIPPED';
export type SafetyStatus = 'SAFE' | 'WARNING' | 'DANGER';

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  custom?: boolean;
}

export interface ProblemTests {
  srcPath: string;
  timeLimit: number; // in milliseconds
  memoryLimit?: number; // in MB
  testCases: TestCase[];
}

export interface TestResult {
  testId: string;
  verdict: Verdict;
  localTimeMs: number;
  estimatedCfTimeMs: number;
  estimatedCfMinMs: number;
  estimatedCfMaxMs: number;
  tleRisk: number; // percentage of time limit (e.g. 85%)
  safetyStatus: SafetyStatus;
  actualOutput: string;
  stderr: string;
  exitCode: number | null;
  signal?: string;
  error?: string;
  diffSummary?: {
    totalExpectedTokens: number;
    totalActualTokens: number;
    firstMismatch?: {
      line: number;
      expected: string;
      actual: string;
    };
  };
}

export interface BenchmarkKernel {
  id: string;
  name: string;
  description: string;
  weight: number;
  localTimeMs: number;
  cfBaselineMs: number;
  speedRatio: number; // cfBaselineMs / localTimeMs (> 1 means user PC is faster than CF)
}

export interface CalibrationProfile {
  timestamp: number;
  cpuModel: string;
  compiler: string;
  compilerVersion: string;
  overallMultiplier: number; // cf_time = local_time * overallMultiplier
  confidenceMargin: number; // e.g. 0.15 (+/- 15%)
  kernels: BenchmarkKernel[];
  cfScore: number; // Composite single-thread performance score (1000 = standard CF node)
  summaryText: string;
}

export interface CompilationResult {
  success: boolean;
  executablePath?: string;
  errorOutput?: string;
  compilationTimeMs: number;
}
