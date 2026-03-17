import type { ToolCall, ExpectedToolCall, InvocationMetrics } from '../types';

/**
 * Evaluates whether the agent correctly decided to call tools (or not).
 *
 * Matching is done by tool name:
 *   TP - actual call matches at least one expected call (by tool name)
 *   FP - actual call has no matching expected call
 *   FN - expected call has no matching actual call
 *
 * Each expected / actual call is consumed at most once to avoid
 * double-counting when the same tool name appears multiple times.
 */
export function evaluateInvocation(
  actual: ToolCall[],
  expected: ExpectedToolCall[],
): InvocationMetrics {
  // Work with mutable copies so we can consume matches
  const remainingExpected = expected.map((e) => e.tool);

  let truePositives = 0;
  let falsePositives = 0;

  for (const call of actual) {
    const matchIndex = remainingExpected.indexOf(call.tool);
    if (matchIndex !== -1) {
      truePositives++;
      remainingExpected.splice(matchIndex, 1);
    } else {
      falsePositives++;
    }
  }

  // Any expected calls not matched are false negatives
  const falseNegatives = remainingExpected.length;

  const precision =
    truePositives + falsePositives === 0
      ? 1 // no actual calls and no expected calls → perfect precision
      : truePositives / (truePositives + falsePositives);

  const recall =
    truePositives + falseNegatives === 0
      ? 1 // no expected calls → nothing missed
      : truePositives / (truePositives + falseNegatives);

  const f1 =
    precision + recall === 0
      ? 0
      : (2 * precision * recall) / (precision + recall);

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    f1,
  };
}
