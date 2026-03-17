import type { ToolCall, ExpectedToolCall, SequenceMetrics } from '../types';

/**
 * Computes the Longest Common Subsequence length for two string arrays
 * using standard dynamic programming.
 */
function lcs(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;

  if (m === 0 || n === 0) return 0;

  // dp[i][j] = LCS length of a[0..i-1] and b[0..j-1]
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  return dp[m][n];
}

/**
 * Evaluates whether tools were called in the correct order.
 *
 * Score = LCS length / max(expectedLength, actualLength)
 *
 * Both empty sequences yield a perfect score of 1.
 */
export function evaluateSequence(
  actual: ToolCall[],
  expected: ExpectedToolCall[],
): SequenceMetrics {
  const expectedSequence = expected.map((e) => e.tool);
  const actualSequence = actual.map((a) => a.tool);

  const expectedLength = expectedSequence.length;
  const actualLength = actualSequence.length;

  if (expectedLength === 0 && actualLength === 0) {
    return {
      lcsLength: 0,
      expectedLength: 0,
      actualLength: 0,
      score: 1,
      expectedSequence,
      actualSequence,
    };
  }

  const lcsLength = lcs(expectedSequence, actualSequence);
  const score = lcsLength / Math.max(expectedLength, actualLength);

  return {
    lcsLength,
    expectedLength,
    actualLength,
    score,
    expectedSequence,
    actualSequence,
  };
}
