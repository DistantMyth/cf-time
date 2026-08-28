# CF-Time ⚡

**Codeforces Time Estimator & Competitive Programming Test Runner for VS Code**

Stop guessing whether your $O(N \log N)$ or heavy-constant solution will pass or TLE on Codeforces! **CF-Time** benchmarks your PC hardware against the standard Codeforces Linux Judge server baseline, executes your solutions with microsecond precision, and estimates the exact execution time and TLE risk on Codeforces.

---

## Key Features

- 🖥️ **PC vs Codeforces Hardware Calibration**:
  Runs a comprehensive micro-benchmark suite covering ALU & Bitwise operations, 64-bit Modulo arithmetic ($10^9+7$), Random memory access (cache misses in 32MB buffer), Sequential streaming, and `std::sort`.
- ⏱️ **Codeforces Time Estimation & TLE Gauge**:
  Displays both **Local Execution Time** and **Estimated Codeforces Time** with visual safety gauges:
  - 🟢 **Safe**: $< 70\%$ of time limit.
  - 🟡 **Warning**: $70\% - 100\%$ of time limit (caution for edge cases).
  - 🔴 **Danger**: $> 100\%$ of time limit (high risk of Time Limit Exceeded).
- 🧩 **Zero Port Conflicts**:
  Stripped out background Competitive Companion HTTP servers so CF-Time never collides with an existing CPH installation.
- 📥 **CPH Interoperability**:
  One-click **Import CPH** feature to load existing test cases from `.cph/` folders seamlessly.
- 🧪 **CPH-Style Test Case Management**:
  Add, edit, run, and delete test cases directly in the VS Code sidebar. Features AC, WA, TLE, and RTE verdict detection with token-by-token diffing and float epsilon tolerance.
- ⚡ **Multi-Language Support**:
  First-class support for C++ (`-O3 -std=c++20`), Python (`python3`/`pypy3`), Java, and Rust.

---

## Keyboard Shortcuts

| Command | Windows / Linux | macOS |
| :--- | :--- | :--- |
| **Run All Tests** | `Ctrl + Alt + B` | `Cmd + Alt + B` |
| **Add Test Case** | `Ctrl + Alt + N` | `Cmd + Alt + N` |
| **Benchmark PC** | `Ctrl + Alt + C` | `Cmd + Alt + C` |

---

## Extension Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| `cfTime.cpp.compiler` | `g++` | C++ compiler command |
| `cfTime.cpp.compileFlags` | `-O3 -std=c++20` | Compiler flags for C++ solutions |
| `cfTime.defaultTimeLimit` | `1000` | Default problem time limit (ms) |
| `cfTime.checkFloats` | `true` | Enable float comparison with epsilon |
| `cfTime.floatEpsilon` | `1e-6` | Float comparison tolerance |

---

## How It Works

1. **Benchmark Calibration**:
   Modern CPUs (Apple Silicon, Ryzen 7000/9000, Intel 13th/14th Gen) often run 1.5x - 2.5x faster than contest judge servers. CF-Time runs calibrated micro-benchmarks to determine your machine's hardware multiplier $\alpha$ relative to Codeforces reference servers.
2. **Execution & Estimation**:
   When you run your solution on a test case, CF-Time captures the execution time $T_{\text{local}}$ and computes:
   $$T_{\text{CF}} = T_{\text{local}} \times \alpha$$
   providing an estimated execution window $[T_{\text{min}}, T_{\text{max}}]$ and TLE safety rating.
