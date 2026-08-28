import * as vscode from 'vscode';
import { CfTimeViewProvider } from './views/cfTimeViewProvider';

export function activate(context: vscode.ExtensionContext) {
  console.log('CF-Time extension is now active!');

  const provider = new CfTimeViewProvider(context.extensionUri, context.globalState);

  // Register Webview View
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(CfTimeViewProvider.viewType, provider)
  );

  // Status Bar Item
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.text = '$(dashboard) CF-Time';
  statusBarItem.tooltip = 'CF-Time: Codeforces Time Estimator & Test Runner';
  statusBarItem.command = 'cf-time.runTests';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // Register Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('cf-time.runTests', async () => {
      await vscode.commands.executeCommand('cfTimeView.focus');
      provider.syncActiveEditor();
      await provider.runAllTests();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cf-time.addTestCase', async () => {
      await vscode.commands.executeCommand('cfTimeView.focus');
      provider.syncActiveEditor();
      await provider.addTestCase();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cf-time.benchmark', async () => {
      await vscode.commands.executeCommand('cfTimeView.focus');
      await provider.runBenchmark();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cf-time.importFromCph', () => {
      provider.syncActiveEditor();
      provider.importCph();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cf-time.clearTests', () => {
      provider.clearAllTests();
    })
  );

  // Listen to editor changes
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(() => {
      provider.syncActiveEditor();
    })
  );
}

export function deactivate() {
  console.log('CF-Time extension deactivated.');
}
