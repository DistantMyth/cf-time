const assert = require('assert');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Import compiled/source modules
const { VerdictChecker } = require('../out/runner/verdictChecker');
const { TimeEstimator } = require('../out/benchmark/estimator');
const { BenchmarkRunner } = require('../out/benchmark/benchmarkRunner');
const { CodeRunner } = require('../out/runner/codeRunner');
const { TestCaseStore } = require('../out/storage/testCaseStore');
const { CphImporter } = require('../out/storage/cphImporter');

let passedTests = 0;
let totalTests = 0;

function it(desc, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${desc}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function itAsync(desc, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ ${desc}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function runAll() {
  console.log('\n=== Running cf-time Test Suite ===\n');

  console.log('--- 1. Verdict Checker Tests ---');
  it('Should accept exact matching tokens', () => {
    const res = VerdictChecker.check('42\nhello', '42\nhello');
    assert.strictEqual(res.isCorrect, true);
  });

  it('Should accept output with trailing whitespace and newline variations', () => {
    const res = VerdictChecker.check('1 2 3\n4 5 6\n', '1  2   3 \r\n 4  5 6   \n\n');
    assert.strictEqual(res.isCorrect, true);
  });

  it('Should accept float numbers within epsilon tolerance', () => {
    const res = VerdictChecker.check('3.14159265', '3.14159270', { checkFloats: true, floatEpsilon: 1e-6 });
    assert.strictEqual(res.isCorrect, true);
  });

  it('Should reject incorrect outputs and pinpoint mismatch', () => {
    const res = VerdictChecker.check('10 20 30', '10 25 30');
    assert.strictEqual(res.isCorrect, false);
    assert.strictEqual(res.firstMismatch.expected, '20');
    assert.strictEqual(res.firstMismatch.actual, '25');
  });

  console.log('\n--- 2. Time Estimator Tests ---');
  it('Should calculate safe estimation for fast execution', () => {
    const mockProfile = {
      timestamp: Date.now(),
      cpuModel: 'Test CPU',
      compiler: 'g++',
      compilerVersion: '13.0',
      overallMultiplier: 1.5,
      confidenceMargin: 0.15,
      kernels: [],
      cfScore: 1500,
      summaryText: '1.5x faster'
    };

    const est = TimeEstimator.estimate(100, 1000, mockProfile);
    assert.strictEqual(est.estimatedCfTimeMs, 150);
    assert.strictEqual(est.safetyStatus, 'SAFE');
    assert.strictEqual(est.tleRisk, 15);
  });

  it('Should flag warning when execution is close to limit', () => {
    const mockProfile = {
      timestamp: Date.now(),
      cpuModel: 'Test CPU',
      compiler: 'g++',
      compilerVersion: '13.0',
      overallMultiplier: 2.0,
      confidenceMargin: 0.15,
      kernels: [],
      cfScore: 2000,
      summaryText: '2.0x faster'
    };

    // 400ms * 2.0 = 800ms on 1000ms limit -> 80% (WARNING)
    const est = TimeEstimator.estimate(400, 1000, mockProfile);
    assert.strictEqual(est.estimatedCfTimeMs, 800);
    assert.strictEqual(est.safetyStatus, 'WARNING');
  });

  it('Should flag danger / TLE when execution exceeds limit', () => {
    const mockProfile = {
      timestamp: Date.now(),
      cpuModel: 'Test CPU',
      compiler: 'g++',
      compilerVersion: '13.0',
      overallMultiplier: 2.0,
      confidenceMargin: 0.15,
      kernels: [],
      cfScore: 2000,
      summaryText: '2.0x faster'
    };

    // 600ms * 2.0 = 1200ms on 1000ms limit -> DANGER
    const est = TimeEstimator.estimate(600, 1000, mockProfile);
    assert.strictEqual(est.estimatedCfTimeMs, 1200);
    assert.strictEqual(est.safetyStatus, 'DANGER');
  });

  console.log('\n--- 3. Storage & CPH Importer Tests ---');
  it('Should save and load problem test cases properly', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cftime-test-'));
    const dummySrc = path.join(tmpDir, 'solution.cpp');
    fs.writeFileSync(dummySrc, 'int main() {}');

    const tests = {
      srcPath: dummySrc,
      timeLimit: 2000,
      memoryLimit: 512,
      testCases: [
        { id: 't-1', input: '5\n', expectedOutput: '10\n' },
        { id: 't-2', input: '7\n', expectedOutput: '14\n' }
      ]
    };

    TestCaseStore.saveTests(tests, tmpDir);
    const loaded = TestCaseStore.loadTests(dummySrc, 1000, tmpDir);

    assert.strictEqual(loaded.timeLimit, 2000);
    assert.strictEqual(loaded.testCases.length, 2);
    assert.strictEqual(loaded.testCases[0].input, '5\n');
    assert.strictEqual(loaded.testCases[1].expectedOutput, '14\n');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('Should import test cases from .cph folder structure', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cftime-cph-'));
    const dummySrc = path.join(tmpDir, 'taskA.cpp');
    fs.writeFileSync(dummySrc, 'int main() {}');

    const cphDir = path.join(tmpDir, '.cph');
    fs.mkdirSync(cphDir, { recursive: true });
    
    const mockCphData = {
      name: 'Task A',
      timeLimit: 1500,
      tests: [
        { id: 0, input: '1 2\n', output: '3\n' },
        { id: 1, input: '10 20\n', output: '30\n' }
      ]
    };
    fs.writeFileSync(path.join(cphDir, '.taskA.cpp_1234.prob'), JSON.stringify(mockCphData));

    const imported = CphImporter.findAndImportCphTests(dummySrc, tmpDir);
    assert.notStrictEqual(imported, null);
    assert.strictEqual(imported.timeLimit, 1500);
    assert.strictEqual(imported.testCases.length, 2);
    assert.strictEqual(imported.testCases[0].input, '1 2\n');
    assert.strictEqual(imported.testCases[0].expectedOutput, '3\n');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  console.log('\n--- 4. Code Runner & C++ Execution Tests ---');
  await itAsync('Should compile and run C++ solution, returning AC verdict and time estimation', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cftime-run-'));
    const cppCode = `
      #include <iostream>
      using namespace std;
      int main() {
        int a, b;
        if (cin >> a >> b) {
          cout << (a + b) << endl;
        }
        return 0;
      }
    `;
    const srcPath = path.join(tmpDir, 'add.cpp');
    fs.writeFileSync(srcPath, cppCode);

    const runner = new CodeRunner();
    const compResult = await runner.compile(srcPath);
    assert.strictEqual(compResult.success, true);

    const profile = BenchmarkRunner.getDefaultProfile();
    const testCase = { id: 'tc-1', input: '15 27\n', expectedOutput: '42\n' };
    const res = await runner.runTestCase(testCase, 1000, profile);

    assert.strictEqual(res.verdict, 'AC');
    assert.strictEqual(res.actualOutput.trim(), '42');
    assert.strictEqual(res.exitCode, 0);
    assert(res.localTimeMs >= 0);
    assert(res.estimatedCfTimeMs >= 0);
    assert.strictEqual(res.safetyStatus, 'SAFE');

    runner.cleanup();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await itAsync('Should detect Wrong Answer (WA) and output mismatch info', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cftime-run-'));
    const cppCode = `
      #include <iostream>
      using namespace std;
      int main() {
        int a, b;
        if (cin >> a >> b) {
          cout << (a * b) << endl; // Intentional bug: * instead of +
        }
        return 0;
      }
    `;
    const srcPath = path.join(tmpDir, 'bug.cpp');
    fs.writeFileSync(srcPath, cppCode);

    const runner = new CodeRunner();
    await runner.compile(srcPath);

    const profile = BenchmarkRunner.getDefaultProfile();
    const testCase = { id: 'tc-1', input: '2 3\n', expectedOutput: '5\n' };
    const res = await runner.runTestCase(testCase, 1000, profile);

    assert.strictEqual(res.verdict, 'WA');
    assert.strictEqual(res.actualOutput.trim(), '6');
    assert.notStrictEqual(res.diffSummary, undefined);
    assert.strictEqual(res.diffSummary.firstMismatch.expected, '5');
    assert.strictEqual(res.diffSummary.firstMismatch.actual, '6');

    runner.cleanup();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await itAsync('Should detect Runtime Error (RTE) on crash / exception', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cftime-run-'));
    const cppCode = `
      #include <iostream>
      #include <cstdlib>
      using namespace std;
      int main() {
        abort(); // Force abort
        return 0;
      }
    `;
    const srcPath = path.join(tmpDir, 'crash.cpp');
    fs.writeFileSync(srcPath, cppCode);

    const runner = new CodeRunner();
    await runner.compile(srcPath);

    const profile = BenchmarkRunner.getDefaultProfile();
    const testCase = { id: 'tc-1', input: '', expectedOutput: '' };
    const res = await runner.runTestCase(testCase, 1000, profile);

    assert.strictEqual(res.verdict, 'RTE');
    assert.notStrictEqual(res.exitCode, 0);

    runner.cleanup();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  console.log('\n--- 5. Benchmark Calibration Engine Test ---');
  await itAsync('Should run full benchmark suite and produce valid calibration profile', async () => {
    const benchmarksDir = path.join(__dirname, '..', 'src', 'benchmark', 'benchmarks');
    const profile = await BenchmarkRunner.runBenchmark(benchmarksDir);

    assert(profile.overallMultiplier > 0, 'overallMultiplier must be positive');
    assert(profile.kernels.length >= 6, 'Must have at least 6 benchmark kernels');
    assert(profile.cfScore > 0, 'cfScore must be positive');
    console.log(`    → Benchmarked Score: ${profile.cfScore}, Multiplier: ${profile.overallMultiplier}x`);
    console.log(`    → Summary: ${profile.summaryText}`);
  });

  console.log(`\n=== Tests Finished: ${passedTests}/${totalTests} Passed ===\n`);
}

runAll().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
