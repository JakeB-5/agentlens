import type {
  LLMProvider,
  Scenario,
  MetricWeights,
  ReliabilityConfig,
  ReliabilityResult,
  EvaluationResult,
} from '../types';
import { runScenario } from './single';

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Serialises a tool call sequence to a stable string for consistency comparison.
 * Two runs are "identical" when their tool names match in the same order.
 */
function serializeSequence(result: EvaluationResult): string {
  return result.actual.map((tc) => tc.tool).join(',');
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function stdDev(values: number[], avg: number): number {
  if (values.length < 2) return 0;
  const variance =
    values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Runs the same scenario N times and aggregates reliability statistics.
 *
 * Supports sequential execution (default) and bounded parallel execution.
 * `consistency` is the fraction of runs whose tool-call sequence matches
 * the most common sequence observed across all runs.
 */
export async function runReliabilityTest(
  provider: LLMProvider,
  scenario: Scenario,
  model: string,
  config: ReliabilityConfig,
  weights?: MetricWeights,
): Promise<ReliabilityResult> {
  const {
    iterations,
    delay = 0,
    parallel = false,
    concurrency = iterations,
  } = config;

  let iterationResults: EvaluationResult[];

  if (parallel) {
    // Run in batches bounded by concurrency
    iterationResults = [];
    let i = 0;
    while (i < iterations) {
      const batchSize = Math.min(concurrency, iterations - i);
      const batch = Array.from({ length: batchSize }, () =>
        runScenario(provider, scenario, model, weights),
      );
      const batchResults = await Promise.all(batch);
      iterationResults.push(...batchResults);
      i += batchSize;
      if (delay > 0 && i < iterations) {
        await sleep(delay);
      }
    }
  } else {
    // Sequential execution
    iterationResults = [];
    for (let i = 0; i < iterations; i++) {
      const result = await runScenario(provider, scenario, model, weights);
      iterationResults.push(result);
      if (delay > 0 && i < iterations - 1) {
        await sleep(delay);
      }
    }
  }

  const scores = iterationResults.map((r) => r.metrics.overallScore);
  const avg = mean(scores);
  const sd = stdDev(scores, avg);
  const minScore = scores.length > 0 ? Math.min(...scores) : 0;
  const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
  const coefficientOfVariation = avg === 0 ? 0 : sd / avg;

  // Consistency: fraction of runs matching the modal (most common) sequence
  const sequenceCounts = new Map<string, number>();
  for (const result of iterationResults) {
    const key = serializeSequence(result);
    sequenceCounts.set(key, (sequenceCounts.get(key) ?? 0) + 1);
  }
  const maxCount =
    sequenceCounts.size > 0 ? Math.max(...sequenceCounts.values()) : 0;
  const consistency = iterations === 0 ? 1 : maxCount / iterations;

  return {
    scenario: scenario.name,
    iterations,
    metrics: {
      meanScore: avg,
      standardDeviation: sd,
      minScore,
      maxScore,
      consistency,
      coefficientOfVariation,
    },
    iterationResults,
  };
}
