import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { ProblemTests, TestCase, TestResult, CalibrationProfile } from '../types';
import { TestCaseStore } from '../storage/testCaseStore';
import { CphImporter } from '../storage/cphImporter';
import { BenchmarkRunner } from '../benchmark/benchmarkRunner';
import { CodeRunner, RunOptions } from '../runner/codeRunner';
import { getWebviewContent } from './webviewContent';

export class CfTimeViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'cfTimeView';
  private _view?: vscode.WebviewView;
  private _currentFile: string | null = null;
  private _problemTests: ProblemTests | null = null;
  private _testResults: Record<string, TestResult> = {};
  private _calibrationProfile: CalibrationProfile;
  private _isRunning: boolean = false;

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly _globalState: vscode.Memento
  ) {
    const savedProfile = this._globalState.get<CalibrationProfile>('calibrationProfile');
    this._calibrationProfile = savedProfile || BenchmarkRunner.getDefaultProfile();
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri]
    };

    webviewView.webview.html = getWebviewContent(webviewView.webview.cspSource);

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case 'ready':
          this.syncActiveEditor();
          break;
        case 'addTestCase':
          this.addTestCase();
          break;
        case 'updateTestCase':
          this.updateTestCase(data.testId, data.input, data.expectedOutput);
          break;
        case 'deleteTestCase':
          this.deleteTestCase(data.testId);
          break;
        case 'setTimeLimit':
          this.setTimeLimit(data.timeLimit);
          break;
        case 'runAllTests':
          await this.runAllTests();
          break;
        case 'runSingleTest':
          await this.runSingleTest(data.testId);
          break;
        case 'runBenchmark':
          await this.runBenchmark();
          break;
        case 'importCph':
          this.importCph();
          break;
        case 'clearAllTests':
          this.clearAllTests();
          break;
      }
    });

    this.syncActiveEditor();
  }

  public syncActiveEditor() {
    const editor = vscode.window.activeTextEditor;
    if (editor && !editor.document.isUntitled) {
      const filePath = editor.document.fileName;
      const ext = path.extname(filePath).toLowerCase();
      const validExtensions = ['.cpp', '.cc', '.cxx', '.c', '.py', '.java', '.rs'];
      
      if (validExtensions.includes(ext)) {
        this.loadFile(filePath);
        return;
      }
    }

    if (!this._currentFile) {
      this.sendStateToWebview();
    }
  }

  public loadFile(filePath: string) {
    this._currentFile = filePath;
    const config = vscode.workspace.getConfiguration('cfTime');
    const defaultTimeLimit = config.get<number>('defaultTimeLimit', 1000);
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

    this._problemTests = TestCaseStore.loadTests(filePath, defaultTimeLimit, workspaceRoot);
    this._testResults = {};
    this.sendStateToWebview();
  }

  public async addTestCase() {
    if (!this._problemTests || !this._currentFile) return;

    const newId = `test-${Date.now()}-${this._problemTests.testCases.length + 1}`;
    this._problemTests.testCases.push({
      id: newId,
      input: '',
      expectedOutput: ''
    });

    this.saveCurrentTests();
    this.sendStateToWebview();
  }

  public updateTestCase(testId: string, input: string, expectedOutput: string) {
    if (!this._problemTests) return;

    const tc = this._problemTests.testCases.find(t => t.id === testId);
    if (tc) {
      tc.input = input;
      tc.expectedOutput = expectedOutput;
      this.saveCurrentTests();
    }
  }

  public deleteTestCase(testId: string) {
    if (!this._problemTests) return;

    this._problemTests.testCases = this._problemTests.testCases.filter(t => t.id !== testId);
    delete this._testResults[testId];
    this.saveCurrentTests();
    this.sendStateToWebview();
  }

  public setTimeLimit(timeLimit: number) {
    if (!this._problemTests) return;
    this._problemTests.timeLimit = timeLimit;
    this.saveCurrentTests();
  }

  public clearAllTests() {
    if (!this._problemTests || !this._currentFile) return;
    this._problemTests.testCases = [];
    this._testResults = {};
    this.saveCurrentTests();
    this.sendStateToWebview();
  }

  public importCph() {
    if (!this._currentFile) {
      vscode.window.showWarningMessage('Please open a solution source file to import test cases for.');
      return;
    }
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const imported = CphImporter.findAndImportCphTests(this._currentFile, workspaceRoot);

    if (imported && imported.testCases.length > 0) {
      this._problemTests = imported;
      this._testResults = {};
      this.saveCurrentTests();
      this.sendStateToWebview();
      vscode.window.showInformationMessage(`Successfully imported ${imported.testCases.length} test cases from CPH!`);
    } else {
      vscode.window.showInformationMessage('No matching CPH test case files found in .cph/ or current directory.');
    }
  }

  public async runBenchmark(): Promise<CalibrationProfile> {
    const config = vscode.workspace.getConfiguration('cfTime');
    const cppCompiler = config.get<string>('cpp.compiler', 'g++');
    const compileFlags = config.get<string>('cpp.compileFlags', '-O3 -std=c++20');

    let benchmarksDir = path.join(this._extensionUri.fsPath, 'dist', 'benchmarks');
    if (!fs.existsSync(benchmarksDir)) {
      benchmarksDir = path.join(this._extensionUri.fsPath, 'src', 'benchmark', 'benchmarks');
    }

    return vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: 'CF-Time: Benchmarking PC vs Codeforces servers...',
      cancellable: false
    }, async () => {
      try {
        const profile = await BenchmarkRunner.runBenchmark(benchmarksDir, cppCompiler, compileFlags);
        this._calibrationProfile = profile;
        await this._globalState.update('calibrationProfile', profile);

        this._view?.webview.postMessage({
          type: 'calibrationUpdated',
          profile
        });

        vscode.window.showInformationMessage(`CF-Time Benchmark complete: Your PC is ${profile.overallMultiplier.toFixed(2)}x vs Codeforces servers!`);
        return profile;
      } catch (err: any) {
        vscode.window.showErrorMessage(`Benchmark error: ${err.message}`);
        return this._calibrationProfile;
      }
    });
  }

  public async runAllTests(): Promise<void> {
    if (!this._currentFile || !this._problemTests) {
      vscode.window.showWarningMessage('No active competitive programming file or tests loaded.');
      return;
    }

    if (this._isRunning) return;
    this._isRunning = true;
    this.sendStateToWebview();

    const config = vscode.workspace.getConfiguration('cfTime');
    const options: RunOptions = {
      cppCompiler: config.get<string>('cpp.compiler', 'g++'),
      cppCompileFlags: config.get<string>('cpp.compileFlags', '-O3 -std=c++20'),
      pythonCommand: config.get<string>('python.command', 'python3'),
      javaCompiler: config.get<string>('java.compiler', 'javac'),
      javaRunner: config.get<string>('java.runner', 'java'),
      checkFloats: config.get<boolean>('checkFloats', true),
      floatEpsilon: config.get<number>('floatEpsilon', 1e-6)
    };

    const runner = new CodeRunner();

    try {
      // 1. Compile
      const compResult = await runner.compile(this._currentFile, options);
      if (!compResult.success) {
        vscode.window.showErrorMessage(`Compilation Error:\n${compResult.errorOutput}`);
        // Set all tests to CE
        for (const tc of this._problemTests.testCases) {
          this._testResults[tc.id] = {
            testId: tc.id,
            verdict: 'CE',
            localTimeMs: 0,
            estimatedCfTimeMs: 0,
            estimatedCfMinMs: 0,
            estimatedCfMaxMs: 0,
            tleRisk: 0,
            safetyStatus: 'DANGER',
            actualOutput: '',
            stderr: compResult.errorOutput || 'Compilation Error',
            exitCode: 1
          };
          this._view?.webview.postMessage({
            type: 'testResult',
            result: this._testResults[tc.id]
          });
        }
        return;
      }

      // 2. Run Test Cases
      for (const tc of this._problemTests.testCases) {
        // Mark as running
        this._testResults[tc.id] = {
          testId: tc.id,
          verdict: 'RUNNING',
          localTimeMs: 0,
          estimatedCfTimeMs: 0,
          estimatedCfMinMs: 0,
          estimatedCfMaxMs: 0,
          tleRisk: 0,
          safetyStatus: 'SAFE',
          actualOutput: '',
          stderr: '',
          exitCode: null
        };
        this._view?.webview.postMessage({
          type: 'testResult',
          result: this._testResults[tc.id]
        });

        const result = await runner.runTestCase(
          tc,
          this._problemTests.timeLimit,
          this._calibrationProfile,
          options
        );

        this._testResults[tc.id] = result;
        this._view?.webview.postMessage({
          type: 'testResult',
          result
        });
      }
    } finally {
      runner.cleanup();
      this._isRunning = false;
      this._view?.webview.postMessage({ type: 'runFinished' });
    }
  }

  public async runSingleTest(testId: string): Promise<void> {
    if (!this._currentFile || !this._problemTests) return;
    const tc = this._problemTests.testCases.find(t => t.id === testId);
    if (!tc) return;

    const config = vscode.workspace.getConfiguration('cfTime');
    const options: RunOptions = {
      cppCompiler: config.get<string>('cpp.compiler', 'g++'),
      cppCompileFlags: config.get<string>('cpp.compileFlags', '-O3 -std=c++20'),
      pythonCommand: config.get<string>('python.command', 'python3'),
      javaCompiler: config.get<string>('java.compiler', 'javac'),
      javaRunner: config.get<string>('java.runner', 'java'),
      checkFloats: config.get<boolean>('checkFloats', true),
      floatEpsilon: config.get<number>('floatEpsilon', 1e-6)
    };

    const runner = new CodeRunner();

    try {
      const compResult = await runner.compile(this._currentFile, options);
      if (!compResult.success) {
        vscode.window.showErrorMessage(`Compilation Error:\n${compResult.errorOutput}`);
        return;
      }

      this._testResults[tc.id] = {
        testId: tc.id,
        verdict: 'RUNNING',
        localTimeMs: 0,
        estimatedCfTimeMs: 0,
        estimatedCfMinMs: 0,
        estimatedCfMaxMs: 0,
        tleRisk: 0,
        safetyStatus: 'SAFE',
        actualOutput: '',
        stderr: '',
        exitCode: null
      };
      this._view?.webview.postMessage({
        type: 'testResult',
        result: this._testResults[tc.id]
      });

      const result = await runner.runTestCase(
        tc,
        this._problemTests.timeLimit,
        this._calibrationProfile,
        options
      );

      this._testResults[tc.id] = result;
      this._view?.webview.postMessage({
        type: 'testResult',
        result
      });
    } finally {
      runner.cleanup();
      this._view?.webview.postMessage({ type: 'runFinished' });
    }
  }

  private saveCurrentTests() {
    if (this._problemTests && this._currentFile) {
      const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      TestCaseStore.saveTests(this._problemTests, workspaceRoot);
    }
  }

  private sendStateToWebview() {
    if (!this._view) return;

    this._view.webview.postMessage({
      type: 'updateState',
      state: {
        filename: this._currentFile ? path.basename(this._currentFile) : '',
        filePath: this._currentFile || '',
        timeLimit: this._problemTests?.timeLimit || 1000,
        testCases: this._problemTests?.testCases || [],
        results: this._testResults,
        isRunning: this._isRunning,
        calibrationProfile: this._calibrationProfile
      }
    });
  }
}
