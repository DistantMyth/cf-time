import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { TestCase, TestResult, CompilationResult, CalibrationProfile, Verdict } from '../types';
import { VerdictChecker } from './verdictChecker';
import { TimeEstimator } from '../benchmark/estimator';

const execAsync = promisify(exec);

export interface RunOptions {
  cppCompiler?: string;
  cppCompileFlags?: string;
  pythonCommand?: string;
  javaCompiler?: string;
  javaRunner?: string;
  checkFloats?: boolean;
  floatEpsilon?: number;
}

export class CodeRunner {
  private tempDir: string | null = null;
  private currentExecutable: string | null = null;
  private currentLanguage: string = '';

  /**
   * Compiles the source file if necessary.
   */
  public async compile(
    srcPath: string,
    options: RunOptions = {}
  ): Promise<CompilationResult> {
    const ext = path.extname(srcPath).toLowerCase();
    const startTime = Date.now();

    if (!fs.existsSync(srcPath)) {
      return {
        success: false,
        errorOutput: `Source file not found: ${srcPath}`,
        compilationTimeMs: 0
      };
    }

    this.tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-time-run-'));

    if (ext === '.cpp' || ext === '.cc' || ext === '.cxx' || ext === '.c') {
      this.currentLanguage = 'cpp';
      const compiler = options.cppCompiler || 'g++';
      const flags = options.cppCompileFlags || '-O3 -std=c++20';
      const outName = process.platform === 'win32' ? 'sol.exe' : 'sol';
      const outPath = path.join(this.tempDir, outName);

      try {
        const compileCmd = `${compiler} ${flags} "${srcPath}" -o "${outPath}"`;
        const { stderr } = await execAsync(compileCmd, { timeout: 30000 });
        this.currentExecutable = outPath;
        return {
          success: true,
          executablePath: outPath,
          errorOutput: stderr,
          compilationTimeMs: Date.now() - startTime
        };
      } catch (err: any) {
        return {
          success: false,
          errorOutput: err.stderr || err.stdout || err.message || 'Compilation failed',
          compilationTimeMs: Date.now() - startTime
        };
      }
    } else if (ext === '.py') {
      this.currentLanguage = 'python';
      this.currentExecutable = srcPath;
      return {
        success: true,
        executablePath: srcPath,
        compilationTimeMs: Date.now() - startTime
      };
    } else if (ext === '.java') {
      this.currentLanguage = 'java';
      const compiler = options.javaCompiler || 'javac';
      const fileName = path.basename(srcPath);
      const destJava = path.join(this.tempDir, fileName);
      fs.copyFileSync(srcPath, destJava);

      try {
        const { stderr } = await execAsync(`${compiler} "${destJava}"`, { timeout: 30000 });
        const mainClass = path.basename(srcPath, '.java');
        this.currentExecutable = mainClass;
        return {
          success: true,
          executablePath: mainClass,
          errorOutput: stderr,
          compilationTimeMs: Date.now() - startTime
        };
      } catch (err: any) {
        return {
          success: false,
          errorOutput: err.stderr || err.stdout || err.message || 'Java compilation failed',
          compilationTimeMs: Date.now() - startTime
        };
      }
    } else if (ext === '.rs') {
      this.currentLanguage = 'rust';
      const outName = process.platform === 'win32' ? 'sol.exe' : 'sol';
      const outPath = path.join(this.tempDir, outName);

      try {
        const { stderr } = await execAsync(`rustc -O "${srcPath}" -o "${outPath}"`, { timeout: 30000 });
        this.currentExecutable = outPath;
        return {
          success: true,
          executablePath: outPath,
          errorOutput: stderr,
          compilationTimeMs: Date.now() - startTime
        };
      } catch (err: any) {
        return {
          success: false,
          errorOutput: err.stderr || err.stdout || err.message || 'Rust compilation failed',
          compilationTimeMs: Date.now() - startTime
        };
      }
    }

    return {
      success: false,
      errorOutput: `Unsupported file extension: ${ext}`,
      compilationTimeMs: 0
    };
  }

  /**
   * Runs a single testcase against the compiled executable.
   */
  public async runTestCase(
    testCase: TestCase,
    timeLimitMs: number,
    profile: CalibrationProfile,
    options: RunOptions = {}
  ): Promise<TestResult> {
    if (!this.currentExecutable) {
      return {
        testId: testCase.id,
        verdict: 'CE',
        localTimeMs: 0,
        estimatedCfTimeMs: 0,
        estimatedCfMinMs: 0,
        estimatedCfMaxMs: 0,
        tleRisk: 0,
        safetyStatus: 'DANGER',
        actualOutput: '',
        stderr: '',
        exitCode: 1,
        error: 'No compiled executable available.'
      };
    }

    // Determine execution command & arguments
    let cmd = '';
    let args: string[] = [];
    let cwd = this.tempDir || process.cwd();

    if (this.currentLanguage === 'cpp' || this.currentLanguage === 'rust') {
      cmd = this.currentExecutable;
      args = [];
    } else if (this.currentLanguage === 'python') {
      cmd = options.pythonCommand || 'python3';
      args = ['-u', this.currentExecutable];
    } else if (this.currentLanguage === 'java') {
      cmd = options.javaRunner || 'java';
      args = ['-cp', this.tempDir || '.', this.currentExecutable];
    }

    // Safety timeout: 4x the problem time limit or 5 seconds minimum
    const localTimeoutMs = Math.max(5000, timeLimitMs * 4);

    return new Promise<TestResult>((resolve) => {
      let stdout = '';
      let stderr = '';
      let isTimeout = false;
      let timedOutTimer: NodeJS.Timeout | null = null;
      let startTime = process.hrtime.bigint();

      const child = spawn(cmd, args, {
        cwd,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      timedOutTimer = setTimeout(() => {
        isTimeout = true;
        try {
          child.kill('SIGKILL');
        } catch {}
      }, localTimeoutMs);

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('error', (err) => {
        if (timedOutTimer) clearTimeout(timedOutTimer);
        const endTime = process.hrtime.bigint();
        const localTimeMs = Number(endTime - startTime) / 1000000.0;
        const est = TimeEstimator.estimate(localTimeMs, timeLimitMs, profile);

        resolve({
          testId: testCase.id,
          verdict: 'RTE',
          localTimeMs: Math.round(localTimeMs * 10) / 10,
          ...est,
          actualOutput: stdout,
          stderr: stderr + '\n' + err.message,
          exitCode: null,
          error: err.message
        });
      });

      child.on('close', (code, signal) => {
        if (timedOutTimer) clearTimeout(timedOutTimer);
        const endTime = process.hrtime.bigint();
        const localTimeMs = Math.round((Number(endTime - startTime) / 1000000.0) * 10) / 10;
        const est = TimeEstimator.estimate(localTimeMs, timeLimitMs, profile);

        if (isTimeout) {
          resolve({
            testId: testCase.id,
            verdict: 'TLE',
            localTimeMs,
            ...est,
            safetyStatus: 'DANGER',
            actualOutput: stdout,
            stderr: stderr + `\nLocal Execution timed out after ${localTimeoutMs}ms`,
            exitCode: code,
            signal: signal || 'SIGKILL'
          });
          return;
        }

        if (code !== 0 || signal) {
          resolve({
            testId: testCase.id,
            verdict: 'RTE',
            localTimeMs,
            ...est,
            actualOutput: stdout,
            stderr: stderr || (signal ? `Process terminated by signal: ${signal}` : `Process exited with error code ${code}`),
            exitCode: code,
            signal: signal || undefined
          });
          return;
        }

        // Output checking
        const checkResult = VerdictChecker.check(testCase.expectedOutput, stdout, {
          checkFloats: options.checkFloats,
          floatEpsilon: options.floatEpsilon
        });

        let verdict: Verdict = 'AC';
        if (!testCase.expectedOutput || testCase.expectedOutput.trim() === '') {
          // If no expected output provided (custom test / inspection mode)
          verdict = 'AC';
        } else if (!checkResult.isCorrect) {
          verdict = 'WA';
        } else if (est.estimatedCfTimeMs > timeLimitMs) {
          // Completed within local timeout but estimated time on Codeforces exceeds the limit!
          // Note: In CP testing, if output is correct but CF estimate > limit, we still show AC with TLE danger indicator
          verdict = 'AC';
        }

        resolve({
          testId: testCase.id,
          verdict,
          localTimeMs,
          ...est,
          actualOutput: stdout,
          stderr,
          exitCode: code,
          diffSummary: checkResult.firstMismatch ? {
            totalExpectedTokens: checkResult.totalExpectedTokens,
            totalActualTokens: checkResult.totalActualTokens,
            firstMismatch: checkResult.firstMismatch
          } : undefined
        });
      });

      // Send input to process
      try {
        if (testCase.input) {
          child.stdin.write(testCase.input);
        }
        child.stdin.end();
      } catch (err: any) {
        stderr += `\nError writing to stdin: ${err.message}`;
      }
    });
  }

  /**
   * Cleans up temporary build files.
   */
  public cleanup(): void {
    try {
      if (this.tempDir && fs.existsSync(this.tempDir)) {
        fs.rmSync(this.tempDir, { recursive: true, force: true });
      }
    } catch {}
    this.tempDir = null;
    this.currentExecutable = null;
  }
}
