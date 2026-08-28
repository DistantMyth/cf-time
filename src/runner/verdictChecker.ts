export interface CheckOptions {
  checkFloats?: boolean;
  floatEpsilon?: number;
  caseSensitive?: boolean;
}

export interface CheckResult {
  isCorrect: boolean;
  totalExpectedTokens: number;
  totalActualTokens: number;
  firstMismatch?: {
    line: number;
    expected: string;
    actual: string;
  };
}

export class VerdictChecker {
  /**
   * Compares expected and actual output using token-based and line-based CP rules
   */
  public static check(
    expectedOutput: string,
    actualOutput: string,
    options: CheckOptions = {}
  ): CheckResult {
    const checkFloats = options.checkFloats ?? true;
    const floatEpsilon = options.floatEpsilon ?? 1e-6;
    const caseSensitive = options.caseSensitive ?? true;

    // Normalize newlines
    const normExpected = expectedOutput.replace(/\r\n/g, '\n').trim();
    const normActual = actualOutput.replace(/\r\n/g, '\n').trim();

    if (normExpected === normActual) {
      return {
        isCorrect: true,
        totalExpectedTokens: this.tokenize(normExpected).length,
        totalActualTokens: this.tokenize(normActual).length
      };
    }

    // Tokenize
    const expectedTokens = this.tokenize(normExpected);
    const actualTokens = this.tokenize(normActual);

    if (expectedTokens.length !== actualTokens.length) {
      const minLen = Math.min(expectedTokens.length, actualTokens.length);
      let mismatchLine = 1;
      for (let i = 0; i < minLen; i++) {
        if (!this.compareTokens(expectedTokens[i], actualTokens[i], checkFloats, floatEpsilon, caseSensitive)) {
          return {
            isCorrect: false,
            totalExpectedTokens: expectedTokens.length,
            totalActualTokens: actualTokens.length,
            firstMismatch: {
              line: i + 1,
              expected: expectedTokens[i],
              actual: actualTokens[i]
            }
          };
        }
      }
      return {
        isCorrect: false,
        totalExpectedTokens: expectedTokens.length,
        totalActualTokens: actualTokens.length,
        firstMismatch: {
          line: minLen + 1,
          expected: expectedTokens[minLen] || '(End of expected output)',
          actual: actualTokens[minLen] || '(End of actual output)'
        }
      };
    }

    // Compare token by token
    for (let i = 0; i < expectedTokens.length; i++) {
      if (!this.compareTokens(expectedTokens[i], actualTokens[i], checkFloats, floatEpsilon, caseSensitive)) {
        return {
          isCorrect: false,
          totalExpectedTokens: expectedTokens.length,
          totalActualTokens: actualTokens.length,
          firstMismatch: {
            line: i + 1,
            expected: expectedTokens[i],
            actual: actualTokens[i]
          }
        };
      }
    }

    return {
      isCorrect: true,
      totalExpectedTokens: expectedTokens.length,
      totalActualTokens: actualTokens.length
    };
  }

  private static tokenize(text: string): string[] {
    if (!text) return [];
    return text.trim().split(/\s+/).filter(t => t.length > 0);
  }

  private static compareTokens(
    expected: string,
    actual: string,
    checkFloats: boolean,
    floatEpsilon: number,
    caseSensitive: boolean
  ): boolean {
    if (!caseSensitive) {
      expected = expected.toLowerCase();
      actual = actual.toLowerCase();
    }

    if (expected === actual) {
      return true;
    }

    if (checkFloats) {
      const expNum = Number(expected);
      const actNum = Number(actual);
      if (!isNaN(expNum) && !isNaN(actNum) && expected.trim() !== '' && actual.trim() !== '') {
        const diff = Math.abs(expNum - actNum);
        const maxMag = Math.max(Math.abs(expNum), Math.abs(actNum), 1.0);
        // Relative or absolute error <= epsilon
        if (diff <= floatEpsilon || (diff / maxMag) <= floatEpsilon) {
          return true;
        }
      }
    }

    return false;
  }
}
