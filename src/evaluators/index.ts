import type {
  ToolCall,
  ExpectedToolCall,
  EvaluationMetrics,
  MetricWeights,
} from '../types';
import { DEFAULT_WEIGHTS } from '../types';

export { evaluateInvocation } from './invocation';
export { evaluateSelection } from './selection';
export { evaluateParameters } from './parameters';
export { evaluateSequence } from './sequence';

import { evaluateInvocation } from './invocation';
import { evaluateSelection } from './selection';
import { evaluateParameters } from './parameters';
import { evaluateSequence } from './sequence';

/**
 * Runs all four evaluators and computes a weighted overall score.
 *
 * Weights default to DEFAULT_WEIGHTS (invocation 0.25, selection 0.30,
 * parameters 0.30, sequence 0.15).  Custom weights need not sum to 1 —
 * the function normalises them automatically.
 */
export function evaluateToolCalls(
  actual: ToolCall[],
  expected: ExpectedToolCall[],
  weights?: MetricWeights,
): EvaluationMetrics {
  const invocation = evaluateInvocation(actual, expected);
  const selection = evaluateSelection(actual, expected);
  const parameters = evaluateParameters(actual, expected);
  const sequence = evaluateSequence(actual, expected);

  const w = weights ?? DEFAULT_WEIGHTS;

  // Normalise weights so they always sum to 1
  const weightSum = w.invocation + w.selection + w.parameters + w.sequence;
  const norm = weightSum === 0 ? 1 : weightSum;

  const overallScore =
    (w.invocation * invocation.f1 +
      w.selection * selection.accuracy +
      w.parameters * parameters.accuracy +
      w.sequence * sequence.score) /
    norm;

  return {
    invocation,
    selection,
    parameters,
    sequence,
    overallScore,
  };
}
