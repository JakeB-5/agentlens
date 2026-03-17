import type {
  ToolCall,
  ExpectedToolCall,
  ParameterMetrics,
  ParameterDetail,
} from '../types';

/**
 * Deep equality comparison for arbitrary JSON-compatible values.
 */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, i) => deepEqual(item, b[i]));
  }

  if (typeof a === 'object' && typeof b === 'object') {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    const aKeys = Object.keys(aObj);
    const bKeys = Object.keys(bObj);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((key) => deepEqual(aObj[key], bObj[key]));
  }

  return false;
}

/**
 * Evaluates parameter accuracy for each tool call.
 *
 * Only tool calls where both expected and actual use the same tool name
 * (i.e. positionally matched, same index) are analysed.  Calls where the
 * tool name differs are skipped — that is a selection error, not a
 * parameter error.
 *
 * When `partialMatch` is true for a given expected call, only the keys
 * specified in `expected.parameters` are checked; extra actual keys are
 * not penalised.
 *
 * When `expected.parameters` is undefined or empty the call contributes
 * nothing to the totals (no expectations to validate).
 */
export function evaluateParameters(
  actual: ToolCall[],
  expected: ExpectedToolCall[],
): ParameterMetrics {
  let totalExpected = 0;
  let correct = 0;
  let missing = 0;
  let wrongValue = 0;
  let extra = 0;
  const details: ParameterDetail[] = [];

  const pairCount = Math.min(actual.length, expected.length);

  for (let i = 0; i < pairCount; i++) {
    const exp = expected[i];
    const act = actual[i];

    // Skip if the tools don't match at this position (selection error)
    if (exp.tool !== act.tool) continue;

    const expectedParams = exp.parameters ?? {};
    const actualParams = act.parameters ?? {};
    const partialMatch = exp.partialMatch ?? false;

    const expectedKeys = Object.keys(expectedParams);

    // No expectations → nothing to evaluate for this call
    if (expectedKeys.length === 0) continue;

    totalExpected += expectedKeys.length;

    for (const key of expectedKeys) {
      if (!(key in actualParams)) {
        missing++;
        details.push({
          toolName: act.tool,
          paramName: key,
          expected: expectedParams[key],
          actual: undefined,
          status: 'missing',
        });
      } else if (deepEqual(expectedParams[key], actualParams[key])) {
        correct++;
        details.push({
          toolName: act.tool,
          paramName: key,
          expected: expectedParams[key],
          actual: actualParams[key],
          status: 'correct',
        });
      } else {
        wrongValue++;
        details.push({
          toolName: act.tool,
          paramName: key,
          expected: expectedParams[key],
          actual: actualParams[key],
          status: 'wrong_value',
        });
      }
    }

    // Extra keys are only penalised in full-match mode
    if (!partialMatch) {
      const actualKeys = Object.keys(actualParams);
      for (const key of actualKeys) {
        if (!(key in expectedParams)) {
          extra++;
          details.push({
            toolName: act.tool,
            paramName: key,
            expected: undefined,
            actual: actualParams[key],
            status: 'extra',
          });
        }
      }
    }
  }

  const accuracy = totalExpected === 0 ? 1 : correct / totalExpected;

  return {
    totalExpected,
    correct,
    missing,
    extra,
    wrongValue,
    accuracy,
    details,
  };
}
