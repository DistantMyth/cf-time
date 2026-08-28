import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { CalibrationProfile, BenchmarkKernel } from '../types';
import * as baselineData from './benchmarks/baseline.json';

const execAsync = promisify(exec);

export class BenchmarkRunner {
  private static defaultProfile: CalibrationProfile = {
    timestamp: Date.now(),
    cpuModel: os.cpus()[0]?.model || 'Standard CPU',
    compiler: 'Default (Estimated)',
    compilerVersion: 'N/A',
    overallMultiplier: 1.5, // Conservative estimate: local modern PC is ~1.5x faster than CF server
    confidenceMargin: 0.15,
    kernels: baselineData.kernels.map(k => ({
      id: k.id,
      name: k.name,
      description: k.description,
      weight: k.weight,
      localTimeMs: k.cfBaselineMs / 1.5,
      cfBaselineMs: k.cfBaselineMs,
      speedRatio: 1.5
    })),
    cfScore: 1500,
    summaryText: 'Default calibration (1.5x speedup factor). Run Benchmark for exact calibration.'
  };

  public static getDefaultProfile(): CalibrationProfile {
    return { ...this.defaultProfile, timestamp: Date.now() };
  }

  public static async runBenchmark(
    benchmarksDir: string,
    compiler: string = 'g++',
    compileFlags: string = '-O3 -std=c++20'
  ): Promise<CalibrationProfile> {
    const cpuModel = os.cpus()[0]?.model || 'Unknown CPU';
    let compilerVersion = 'Unknown';
    try {
      const { stdout } = await execAsync(`${compiler} --version`);
      compilerVersion = stdout.split('\n')[0].trim();
    } catch {
      // Fallback
    }

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-time-bench-'));
    const cppSource = path.join(benchmarksDir, 'cppBenchmark.cpp');
    const binOut = path.join(tempDir, process.platform === 'win32' ? 'bench.exe' : 'bench');

    let output = '';

    try {
      // 1. Try compiling C++ benchmark
      if (fs.existsSync(cppSource)) {
        const compileCmd = `${compiler} ${compileFlags} "${cppSource}" -o "${binOut}"`;
        await execAsync(compileCmd, { timeout: 30000 });
        
        // 2. Execute benchmark
        const { stdout } = await execAsync(`"${binOut}"`, { timeout: 40000 });
        output = stdout;
      }
    } catch (cppErr) {
      console.warn('C++ benchmark failed, trying Python fallback...', cppErr);
      try {
        const pySource = path.join(benchmarksDir, 'pythonBenchmark.py');
        const { stdout } = await execAsync(`python3 "${pySource}"`, { timeout: 40000 });
        output = stdout;
        compiler = 'python3';
        compilerVersion = 'Python Fallback';
      } catch (pyErr) {
        console.error('All benchmarks failed, using baseline defaults', pyErr);
        return this.getDefaultProfile();
      }
    } finally {
      try {
        if (fs.existsSync(tempDir)) {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }
      } catch {}
    }

    return this.parseBenchmarkOutput(output, cpuModel, compiler, compilerVersion);
  }

  private static parseBenchmarkOutput(
    output: string,
    cpuModel: string,
    compiler: string,
    compilerVersion: string
  ): CalibrationProfile {
    const rawTimes: Record<string, number> = {};
    const lines = output.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('RESULT:')) {
        const parts = trimmed.split(':');
        if (parts.length >= 3) {
          const kernelId = parts[1];
          const ms = parseFloat(parts[2]);
          if (!isNaN(ms) && ms > 0) {
            rawTimes[kernelId] = ms;
          }
        }
      }
    }

    const baselineKernels = baselineData.kernels;
    const computedKernels: BenchmarkKernel[] = [];
    let weightedMultiplierSum = 0;
    let totalWeight = 0;
    const ratios: number[] = [];

    for (const bk of baselineKernels) {
      const localMs = rawTimes[bk.id] || (bk.cfBaselineMs / 1.5);
      const ratio = bk.cfBaselineMs / localMs; // e.g. 265 / 185 = 1.43x
      ratios.push(ratio);

      computedKernels.push({
        id: bk.id,
        name: bk.name,
        description: bk.description,
        weight: bk.weight,
        localTimeMs: Math.round(localMs * 100) / 100,
        cfBaselineMs: bk.cfBaselineMs,
        speedRatio: Math.round(ratio * 100) / 100
      });

      weightedMultiplierSum += ratio * bk.weight;
      totalWeight += bk.weight;
    }

    const overallMultiplier = totalWeight > 0 ? (weightedMultiplierSum / totalWeight) : 1.5;

    // Calculate variance / confidence margin
    const variance = ratios.reduce((acc, r) => acc + Math.pow(r - overallMultiplier, 2), 0) / ratios.length;
    const stdDev = Math.sqrt(variance);
    const confidenceMargin = Math.min(0.35, Math.max(0.08, (stdDev / overallMultiplier)));

    const cfScore = Math.round(overallMultiplier * 1000);
    const speedRatioDisplay = (Math.round(overallMultiplier * 100) / 100);

    let comparison = '';
    if (speedRatioDisplay > 1.05) {
      comparison = `${speedRatioDisplay}x FASTER than Codeforces Judge`;
    } else if (speedRatioDisplay < 0.95) {
      comparison = `${(1 / speedRatioDisplay).toFixed(2)}x SLOWER than Codeforces Judge`;
    } else {
      comparison = `approximately identical to Codeforces Judge`;
    }

    const summaryText = `Your PC (${cpuModel}) is ${comparison}. Estimated multiplier: ${speedRatioDisplay.toFixed(2)}x (±${Math.round(confidenceMargin * 100)}%).`;

    return {
      timestamp: Date.now(),
      cpuModel,
      compiler,
      compilerVersion,
      overallMultiplier: Math.round(overallMultiplier * 1000) / 1000,
      confidenceMargin: Math.round(confidenceMargin * 100) / 100,
      kernels: computedKernels,
      cfScore,
      summaryText
    };
  }
}
