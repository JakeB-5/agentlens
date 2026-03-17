import type { ToolCall, ExpectedToolCall, SelectionMetrics } from '../types';

/**
 * Evaluates whether the agent selected the correct tools.
 *
 * Comparison is positional: for each expected call at index i, the
 * corresponding actual call at index i is inspected.  When actual has
 * fewer entries than expected, the missing positions are counted as
 * null mismatches.
 */
export function evaluateSelection(
  actual: ToolCall[],
  expected: ExpectedToolCall[],
): SelectionMetrics {
  const total = expected.length;

  if (total === 0) {
    return {
      correct: 0,
      total: 0,
      accuracy: 1, // vacuously correct — nothing was expected
      mismatches: [],
    };
  }

  let correct = 0;
  const mismatches: SelectionMetrics['mismatches'] = [];

  for (let i = 0; i < expected.length; i++) {
    const expectedTool = expected[i].tool;
    const actualTool = actual[i]?.tool ?? null;

    if (actualTool === expectedTool) {
      correct++;
    } else {
      mismatches.push({
        expected: expectedTool,
        actual: actualTool,
        index: i,
      });
    }
  }

  const accuracy = correct / total;

  return {
    correct,
    total,
    accuracy,
    mismatches,
  };
}
