import type {
  LLMProvider,
  Scenario,
  MetricWeights,
  EvaluationResult,
  Message,
  ToolCall,
} from '../types';
import { evaluateToolCalls } from '../evaluators';

/**
 * Runs a single scenario against the given provider and returns an
 * EvaluationResult with timing information.
 *
 * Provider errors are caught and stored in `result.error`; metrics in
 * that case reflect an empty actual response (all zeros).
 */
export async function runScenario(
  provider: LLMProvider,
  scenario: Scenario,
  model: string,
  weights?: MetricWeights,
): Promise<EvaluationResult> {
  const messages: Message[] = [];

  if (scenario.systemPrompt) {
    messages.push({ role: 'system', content: scenario.systemPrompt });
  }

  messages.push({ role: 'user', content: scenario.prompt });

  const startMs = Date.now();
  let actual: ToolCall[] = [];
  let errorMessage: string | undefined;

  try {
    const response = await provider.chat({
      model,
      messages,
      tools: scenario.tools,
    });
    actual = response.toolCalls;
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message : String(err);
  }

  const durationMs = Date.now() - startMs;
  const metrics = evaluateToolCalls(actual, scenario.expectedToolCalls, weights);

  return {
    scenario: scenario.name,
    scenarioDescription: scenario.description,
    metrics,
    actual,
    expected: scenario.expectedToolCalls,
    durationMs,
    error: errorMessage,
    provider: provider.name,
    model,
  };
}
