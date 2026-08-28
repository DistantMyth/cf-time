import { CalibrationProfile, SafetyStatus, TestResult } from '../types';

export class TimeEstimator {
  /**
   * Estimate the Codeforces execution time for a given local execution time
   * @param localTimeMs Time taken on user's machine in milliseconds
   * @param timeLimitMs Problem time limit in milliseconds (e.g. 1000 or 2000)
   * @param profile User machine calibration profile
   */
  public static estimate(
    localTimeMs: number,
    timeLimitMs: number,
    profile: CalibrationProfile
  ): {
    estimatedCfTimeMs: number;
    estimatedCfMinMs: number;
    estimatedCfMaxMs: number;
    tleRisk: number;
    safetyStatus: SafetyStatus;
  } {
    // If local time is extremely small (< 2ms), account for minimal process overhead
    const effectiveLocalTime = Math.max(0, localTimeMs);
    const multiplier = profile.overallMultiplier > 0 ? profile.overallMultiplier : 1.5;
    const margin = profile.confidenceMargin || 0.15;

    const estimatedCfTimeMs = Math.round(effectiveLocalTime * multiplier * 10) / 10;
    const estimatedCfMinMs = Math.round(Math.max(0, estimatedCfTimeMs * (1 - margin)) * 10) / 10;
    const estimatedCfMaxMs = Math.round(estimatedCfTimeMs * (1 + margin) * 10) / 10;

    const tleRisk = timeLimitMs > 0 ? Math.round((estimatedCfTimeMs / timeLimitMs) * 1000) / 10 : 0;

    let safetyStatus: SafetyStatus = 'SAFE';
    if (tleRisk > 100 || estimatedCfMaxMs > timeLimitMs) {
      safetyStatus = 'DANGER';
    } else if (tleRisk >= 70 || estimatedCfMaxMs >= 0.85 * timeLimitMs) {
      safetyStatus = 'WARNING';
    } else {
      safetyStatus = 'SAFE';
    }

    return {
      estimatedCfTimeMs,
      estimatedCfMinMs,
      estimatedCfMaxMs,
      tleRisk,
      safetyStatus
    };
  }

  /**
   * Format execution time nicely (e.g. "24 ms", "1.24 s")
   */
  public static formatTime(ms: number): string {
    if (ms < 0) return '0 ms';
    if (ms < 1000) {
      return `${Math.round(ms)} ms`;
    }
    return `${(ms / 1000).toFixed(2)} s`;
  }
}
