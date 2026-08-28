export function getWebviewContent(cspSource: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CF-Time: Codeforces Time Estimator</title>
  <style>
    :root {
      --bg: var(--vscode-editor-background, #1e1e1e);
      --card-bg: var(--vscode-editorWidget-background, #252526);
      --card-border: var(--vscode-widget-border, #333);
      --text: var(--vscode-editor-foreground, #d4d4d4);
      --text-muted: var(--vscode-descriptionForeground, #888);
      --accent: var(--vscode-button-background, #0e639c);
      --accent-hover: var(--vscode-button-hoverBackground, #1177bb);
      --input-bg: var(--vscode-input-background, #3c3c3c);
      --input-border: var(--vscode-input-border, #454545);
      
      --color-ac: #4ec9b0;
      --color-wa: #f14c4c;
      --color-tle: #cca700;
      --color-rte: #d16969;
      --color-running: #3794ff;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      font-size: var(--vscode-font-size, 13px);
      line-height: 1.4;
      padding: 12px;
    }

    /* Header */
    .header {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--card-border);
      padding-bottom: 12px;
    }

    .file-info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .file-name {
      font-weight: 600;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--text);
    }

    .benchmark-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(55, 148, 255, 0.15);
      border: 1px solid rgba(55, 148, 255, 0.4);
      color: #70b0ff;
      border-radius: 12px;
      padding: 2px 10px;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .benchmark-pill:hover {
      background: rgba(55, 148, 255, 0.25);
      border-color: #3794ff;
    }

    .controls-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .time-limit-group {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--text-muted);
    }

    .time-limit-input {
      width: 70px;
      background: var(--input-bg);
      border: 1px solid var(--input-border);
      color: var(--text);
      padding: 3px 6px;
      border-radius: 3px;
      font-family: inherit;
      font-size: 12px;
      text-align: right;
    }

    /* Action Buttons Bar */
    .action-bar {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }

    button {
      background: var(--accent);
      color: var(--vscode-button-foreground, #ffffff);
      border: none;
      padding: 6px 12px;
      border-radius: 3px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background 0.15s;
    }

    button:hover {
      background: var(--accent-hover);
    }

    button.secondary {
      background: transparent;
      border: 1px solid var(--input-border);
      color: var(--text);
    }

    button.secondary:hover {
      background: var(--card-bg);
    }

    button.icon-btn {
      padding: 4px 8px;
      font-size: 12px;
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Test Case Card */
    .test-cases-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .test-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 6px;
      overflow: hidden;
      transition: border-color 0.2s;
    }

    .test-card.status-AC { border-left: 4px solid var(--color-ac); }
    .test-card.status-WA { border-left: 4px solid var(--color-wa); }
    .test-card.status-TLE { border-left: 4px solid var(--color-tle); }
    .test-card.status-RTE { border-left: 4px solid var(--color-rte); }
    .test-card.status-RUNNING { border-left: 4px solid var(--color-running); }

    .test-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid var(--card-border);
      cursor: pointer;
      user-select: none;
    }

    .test-title-area {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .test-title {
      font-weight: 600;
      font-size: 13px;
    }

    .badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .badge-AC { background: rgba(78, 201, 176, 0.2); color: var(--color-ac); }
    .badge-WA { background: rgba(241, 76, 76, 0.2); color: var(--color-wa); }
    .badge-TLE { background: rgba(204, 167, 0, 0.2); color: var(--color-tle); }
    .badge-RTE { background: rgba(209, 105, 105, 0.2); color: var(--color-rte); }
    .badge-RUNNING { background: rgba(55, 148, 255, 0.2); color: var(--color-running); }
    .badge-IDLE { background: rgba(128, 128, 128, 0.2); color: var(--text-muted); }

    /* Time Estimator Gauge */
    .timing-badge-group {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
    }

    .time-pill-local {
      color: var(--text-muted);
      background: rgba(255, 255, 255, 0.05);
      padding: 2px 6px;
      border-radius: 4px;
    }

    .time-pill-cf {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 600;
    }

    .time-pill-cf.safe {
      background: rgba(78, 201, 176, 0.15);
      color: var(--color-ac);
      border: 1px solid rgba(78, 201, 176, 0.3);
    }

    .time-pill-cf.warning {
      background: rgba(204, 167, 0, 0.2);
      color: #ffd700;
      border: 1px solid rgba(204, 167, 0, 0.4);
    }

    .time-pill-cf.danger {
      background: rgba(241, 76, 76, 0.2);
      color: var(--color-wa);
      border: 1px solid rgba(241, 76, 76, 0.4);
    }

    .test-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .test-body {
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .io-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    @media (max-width: 480px) {
      .io-grid {
        grid-template-columns: 1fr;
      }
    }

    .io-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .io-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      display: flex;
      justify-content: space-between;
    }

    .io-textarea {
      width: 100%;
      height: 70px;
      background: var(--input-bg);
      border: 1px solid var(--input-border);
      color: var(--text);
      border-radius: 4px;
      padding: 6px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      resize: vertical;
      line-height: 1.3;
    }

    .output-box {
      width: 100%;
      min-height: 50px;
      max-height: 150px;
      overflow-y: auto;
      background: rgba(0, 0, 0, 0.2);
      border: 1px solid var(--card-border);
      border-radius: 4px;
      padding: 6px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .diff-banner {
      background: rgba(241, 76, 76, 0.1);
      border: 1px solid rgba(241, 76, 76, 0.3);
      padding: 6px 10px;
      border-radius: 4px;
      font-size: 11px;
      color: #ff9999;
    }

    .stderr-box {
      background: rgba(209, 105, 105, 0.1);
      border: 1px solid rgba(209, 105, 105, 0.3);
      padding: 6px;
      border-radius: 4px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      color: #ff9999;
      white-space: pre-wrap;
    }

    /* Modal / Drawer */
    .modal-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.65);
      z-index: 1000;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .modal-overlay.active {
      display: flex;
    }

    .modal-content {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 8px;
      width: 100%;
      max-width: 520px;
      max-height: 90vh;
      overflow-y: auto;
      padding: 16px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.5);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      border-bottom: 1px solid var(--card-border);
      padding-bottom: 8px;
    }

    .modal-title {
      font-size: 15px;
      font-weight: 600;
    }

    .modal-close {
      background: transparent;
      border: none;
      font-size: 18px;
      color: var(--text-muted);
      cursor: pointer;
      padding: 0 4px;
    }

    .benchmark-table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0;
      font-size: 11.5px;
    }

    .benchmark-table th, .benchmark-table td {
      padding: 6px 8px;
      text-align: left;
      border-bottom: 1px solid var(--card-border);
    }

    .benchmark-table th {
      color: var(--text-muted);
      font-weight: 600;
    }

    .score-card {
      background: rgba(55, 148, 255, 0.1);
      border: 1px solid rgba(55, 148, 255, 0.3);
      padding: 12px;
      border-radius: 6px;
      margin-bottom: 12px;
    }

    .score-title {
      font-size: 11px;
      color: #70b0ff;
      text-transform: uppercase;
      font-weight: 600;
    }

    .score-value {
      font-size: 22px;
      font-weight: 700;
      color: #ffffff;
      margin: 4px 0;
    }

    .score-desc {
      font-size: 12px;
      color: var(--text);
    }

    .empty-state {
      text-align: center;
      padding: 30px 10px;
      color: var(--text-muted);
    }

    .empty-state p {
      margin-bottom: 12px;
    }

    .spinner {
      display: inline-block;
      width: 12px;
      height: 12px;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 50%;
      border-top-color: #fff;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  </style>
</head>
<body>

  <!-- Header -->
  <div class="header">
    <div class="file-info-row">
      <div class="file-name">
        <span id="file-icon">📄</span>
        <span id="current-filename">No active file</span>
      </div>
      <div id="benchmark-status-badge" class="benchmark-pill" title="Click to view Codeforces Benchmark details">
        ⚡ <span>Calibrating...</span>
      </div>
    </div>

    <div class="controls-row">
      <div class="time-limit-group">
        <label for="time-limit">Time Limit:</label>
        <input type="number" id="time-limit" class="time-limit-input" value="1000" min="100" max="10000" step="500">
        <span>ms</span>
      </div>
    </div>
  </div>

  <!-- Action Bar -->
  <div class="action-bar">
    <button id="btn-run-all" title="Run all test cases (Ctrl+Alt+B)">
      <span id="run-icon">▶</span> Run All Tests
    </button>
    <button id="btn-add-test" class="secondary" title="Add a new test case (Ctrl+Alt+N)">
      + Add Test
    </button>
    <button id="btn-open-benchmark" class="secondary" title="Benchmark your PC vs Codeforces server">
      📊 Benchmark PC
    </button>
    <button id="btn-import-cph" class="secondary" title="Import test cases from .cph folder if available">
      📥 Import CPH
    </button>
    <button id="btn-clear-all" class="secondary icon-btn" title="Delete all test cases for this file">
      🗑
    </button>
  </div>

  <!-- Test Cases List -->
  <div id="test-cases-container" class="test-cases-list">
    <!-- Populated dynamically via JS -->
  </div>

  <!-- Benchmark Modal -->
  <div id="benchmark-modal" class="modal-overlay">
    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title">🖥️ PC Calibration vs Codeforces Server</div>
        <button id="modal-close-btn" class="modal-close">&times;</button>
      </div>

      <div class="score-card">
        <div class="score-title">Hardware Performance Index</div>
        <div id="modal-cf-score" class="score-value">---</div>
        <div id="modal-summary-text" class="score-desc">Loading benchmark status...</div>
      </div>

      <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 6px;">
        Empirical micro-benchmarks comparing your single-core CPU throughput vs standard Codeforces Linux Judge worker (GCC 13/14 -O3):
      </div>

      <table class="benchmark-table">
        <thead>
          <tr>
            <th>Kernel / Operation</th>
            <th>Your PC</th>
            <th>CF Judge</th>
            <th>Speed Ratio</th>
          </tr>
        </thead>
        <tbody id="modal-benchmark-rows">
          <!-- Populated dynamically -->
        </tbody>
      </table>

      <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px;">
        <button id="btn-run-bench-now" class="accent">
          ⚡ Run Full Benchmark
        </button>
      </div>
    </div>
  </div>

  <script>
    const vscode = acquireVsCodeApi();

    let state = {
      filename: '',
      filePath: '',
      timeLimit: 1000,
      testCases: [],
      results: {},
      isRunning: false,
      calibrationProfile: null
    };

    // Elements
    const filenameEl = document.getElementById('current-filename');
    const timeLimitInput = document.getElementById('time-limit');
    const benchBadge = document.getElementById('benchmark-status-badge');
    const testCasesContainer = document.getElementById('test-cases-container');
    const btnRunAll = document.getElementById('btn-run-all');
    const btnAddTest = document.getElementById('btn-add-test');
    const btnOpenBenchmark = document.getElementById('btn-open-benchmark');
    const btnImportCph = document.getElementById('btn-import-cph');
    const btnClearAll = document.getElementById('btn-clear-all');
    const modal = document.getElementById('benchmark-modal');
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const btnRunBenchNow = document.getElementById('btn-run-bench-now');

    // Handle messages from Extension Host
    window.addEventListener('message', event => {
      const message = event.data;
      switch (message.type) {
        case 'init':
        case 'updateState':
          if (message.state) {
            state = { ...state, ...message.state };
            render();
          }
          break;
        case 'testResult':
          if (message.result) {
            state.results[message.result.testId] = message.result;
            renderTestCards();
          }
          break;
        case 'runFinished':
          state.isRunning = false;
          updateRunButtons();
          break;
        case 'calibrationUpdated':
          state.calibrationProfile = message.profile;
          updateBenchmarkBadge();
          renderBenchmarkModal();
          break;
      }
    });

    function render() {
      filenameEl.textContent = state.filename || 'No active CP file open';
      timeLimitInput.value = state.timeLimit || 1000;
      updateBenchmarkBadge();
      updateRunButtons();
      renderTestCards();
      renderBenchmarkModal();
    }

    function updateBenchmarkBadge() {
      if (!state.calibrationProfile) {
        benchBadge.innerHTML = '⚡ <span>Calibrating...</span>';
        return;
      }
      const mult = state.calibrationProfile.overallMultiplier;
      if (mult > 1.05) {
        benchBadge.innerHTML = '⚡ PC: <b>' + mult.toFixed(2) + 'x</b> faster than CF';
      } else if (mult < 0.95) {
        benchBadge.innerHTML = '⚡ PC: <b>' + (1/mult).toFixed(2) + 'x</b> slower than CF';
      } else {
        benchBadge.innerHTML = '⚡ PC: <b>~1.0x</b> equal to CF';
      }
    }

    function updateRunButtons() {
      btnRunAll.disabled = state.isRunning || !state.filePath;
      if (state.isRunning) {
        btnRunAll.innerHTML = '<span class="spinner"></span> Running...';
      } else {
        btnRunAll.innerHTML = '<span id="run-icon">▶</span> Run All Tests';
      }
    }

    function renderTestCards() {
      if (!state.testCases || state.testCases.length === 0) {
        testCasesContainer.innerHTML = \`
          <div class="empty-state">
            <p>No test cases for this problem yet.</p>
            <button id="btn-empty-add" class="secondary">+ Add First Test Case</button>
          </div>
        \`;
        document.getElementById('btn-empty-add')?.addEventListener('click', () => {
          vscode.postMessage({ type: 'addTestCase' });
        });
        return;
      }

      let html = '';
      state.testCases.forEach((tc, idx) => {
        const res = state.results[tc.id];
        const verdict = res ? res.verdict : 'IDLE';
        
        let verdictBadgeClass = 'badge-' + verdict;
        let timeInfoHtml = '';

        if (res && res.localTimeMs !== undefined) {
          const localTime = res.localTimeMs < 1000 ? Math.round(res.localTimeMs) + ' ms' : (res.localTimeMs/1000).toFixed(2) + ' s';
          const cfTime = res.estimatedCfTimeMs < 1000 ? Math.round(res.estimatedCfTimeMs) + ' ms' : (res.estimatedCfTimeMs/1000).toFixed(2) + ' s';
          
          let safetyClass = 'safe';
          let safetyLabel = 'CF ~' + cfTime;
          
          if (res.safetyStatus === 'DANGER') {
            safetyClass = 'danger';
            safetyLabel = '⚠️ CF ~' + cfTime + ' (TLE Risk!)';
          } else if (res.safetyStatus === 'WARNING') {
            safetyClass = 'warning';
            safetyLabel = '⚠️ CF ~' + cfTime + ' (' + Math.round(res.tleRisk) + '% limit)';
          } else {
            safetyLabel = '🚀 CF ~' + cfTime;
          }

          timeInfoHtml = \`
            <div class="timing-badge-group">
              <span class="time-pill-local" title="Execution time on your local PC">Local: \${localTime}</span>
              <span class="time-pill-cf \${safetyClass}" title="Estimated execution time on Codeforces server">\${safetyLabel}</span>
            </div>
          \`;
        }

        html += \`
          <div class="test-card status-\${verdict}" id="card-\${tc.id}">
            <div class="test-header" onclick="toggleTestBody('\${tc.id}')">
              <div class="test-title-area">
                <span class="test-title">#\${idx + 1}</span>
                <span class="badge \${verdictBadgeClass}">\${verdict}</span>
                \${timeInfoHtml}
              </div>
              <div class="test-actions" onclick="event.stopPropagation()">
                <button class="secondary icon-btn" title="Run this test" onclick="runSingleTest('\${tc.id}')">▶</button>
                <button class="secondary icon-btn" title="Delete test" onclick="deleteTest('\${tc.id}')">&times;</button>
              </div>
            </div>

            <div class="test-body" id="body-\${tc.id}">
              <div class="io-grid">
                <div class="io-field">
                  <div class="io-label">Input</div>
                  <textarea class="io-textarea" id="input-\${tc.id}" onchange="updateTestCase('\${tc.id}')">\${escapeHtml(tc.input)}</textarea>
                </div>
                <div class="io-field">
                  <div class="io-label">Expected Output</div>
                  <textarea class="io-textarea" id="expected-\${tc.id}" onchange="updateTestCase('\${tc.id}')">\${escapeHtml(tc.expectedOutput)}</textarea>
                </div>
              </div>

              \${res && res.actualOutput !== undefined ? \`
                <div class="io-field">
                  <div class="io-label">
                    <span>Actual Output</span>
                    \${res.diffSummary ? '<span style="color: var(--color-wa);">Mismatch found</span>' : ''}
                  </div>
                  <div class="output-box">\${escapeHtml(res.actualOutput || '(No output)')}</div>
                </div>
              \` : ''}

              \${res && res.diffSummary && res.diffSummary.firstMismatch ? \`
                <div class="diff-banner">
                  <b>Mismatch at token #\${res.diffSummary.firstMismatch.line}:</b>
                  Expected <code>\${escapeHtml(res.diffSummary.firstMismatch.expected)}</code>
                  but got <code>\${escapeHtml(res.diffSummary.firstMismatch.actual)}</code>
                </div>
              \` : ''}

              \${res && res.stderr ? \`
                <div class="stderr-box"><b>Runtime Info / Stderr:</b><br>\${escapeHtml(res.stderr)}</div>
              \` : ''}
            </div>
          </div>
        \`;
      });

      testCasesContainer.innerHTML = html;
    }

    function renderBenchmarkModal() {
      const p = state.calibrationProfile;
      if (!p) return;

      document.getElementById('modal-cf-score').textContent = p.cfScore + ' / 1000';
      document.getElementById('modal-summary-text').textContent = p.summaryText;

      let rowsHtml = '';
      p.kernels.forEach(k => {
        const ratioColor = k.speedRatio >= 1 ? 'var(--color-ac)' : 'var(--color-tle)';
        rowsHtml += \`
          <tr>
            <td>
              <b>\${k.name}</b>
              <div style="font-size: 10px; color: var(--text-muted);">\${k.description}</div>
            </td>
            <td>\${k.localTimeMs.toFixed(1)} ms</td>
            <td>\${k.cfBaselineMs.toFixed(1)} ms</td>
            <td style="font-weight: 600; color: \${ratioColor}">\${k.speedRatio.toFixed(2)}x</td>
          </tr>
        \`;
      });
      document.getElementById('modal-benchmark-rows').innerHTML = rowsHtml;
    }

    function toggleTestBody(id) {
      const b = document.getElementById('body-' + id);
      if (b) {
        b.style.display = b.style.display === 'none' ? 'flex' : 'none';
      }
    }

    function runSingleTest(id) {
      vscode.postMessage({ type: 'runSingleTest', testId: id });
    }

    function deleteTest(id) {
      vscode.postMessage({ type: 'deleteTestCase', testId: id });
    }

    function updateTestCase(id) {
      const input = document.getElementById('input-' + id)?.value || '';
      const expectedOutput = document.getElementById('expected-' + id)?.value || '';
      vscode.postMessage({
        type: 'updateTestCase',
        testId: id,
        input,
        expectedOutput
      });
    }

    timeLimitInput.addEventListener('change', () => {
      const val = parseInt(timeLimitInput.value, 10);
      if (!isNaN(val) && val > 0) {
        vscode.postMessage({ type: 'setTimeLimit', timeLimit: val });
      }
    });

    btnRunAll.addEventListener('click', () => {
      vscode.postMessage({ type: 'runAllTests' });
    });

    btnAddTest.addEventListener('click', () => {
      vscode.postMessage({ type: 'addTestCase' });
    });

    btnImportCph.addEventListener('click', () => {
      vscode.postMessage({ type: 'importCph' });
    });

    btnClearAll.addEventListener('click', () => {
      vscode.postMessage({ type: 'clearAllTests' });
    });

    // Modal controls
    benchBadge.addEventListener('click', () => { modal.classList.add('active'); });
    btnOpenBenchmark.addEventListener('click', () => { modal.classList.add('active'); });
    modalCloseBtn.addEventListener('click', () => { modal.classList.remove('active'); });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });

    btnRunBenchNow.addEventListener('click', () => {
      btnRunBenchNow.disabled = true;
      btnRunBenchNow.innerHTML = '<span class="spinner"></span> Running Benchmarks...';
      vscode.postMessage({ type: 'runBenchmark' });
      setTimeout(() => {
        btnRunBenchNow.disabled = false;
        btnRunBenchNow.innerHTML = '⚡ Run Full Benchmark';
      }, 4000);
    });

    function escapeHtml(str) {
      if (!str) return '';
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    // Inform host that webview is ready
    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
}
