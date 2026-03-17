import type { ToolDefinition, Scenario, ScenarioSuite } from '../types';

/**
 * Identity helper for defining a ToolDefinition with full TypeScript type checking.
 * Use this to define tools in your scenario files with proper autocompletion.
 *
 * @example
 * const weatherTool = defineTool({
 *   name: 'get_weather',
 *   description: 'Get current weather for a city.',
 *   parameters: {
 *     type: 'object',
 *     properties: {
 *       city: { type: 'string', description: 'City name' },
 *     },
 *     required: ['city'],
 *   },
 * });
 */
export function defineTool(tool: ToolDefinition): ToolDefinition {
  return tool;
}

/**
 * Identity helper for defining a Scenario with full TypeScript type checking.
 *
 * @example
 * const myScenario = defineScenario({
 *   name: 'Weather lookup',
 *   tools: [weatherTool],
 *   prompt: "What's the weather in Paris?",
 *   expectedToolCalls: [{ tool: 'get_weather', parameters: { city: 'Paris' }, partialMatch: true }],
 * });
 */
export function defineScenario(scenario: Scenario): Scenario {
  return scenario;
}

/**
 * Identity helper for defining a ScenarioSuite with full TypeScript type checking.
 *
 * @example
 * const mySuite = defineSuite({
 *   name: 'Weather Tests',
 *   scenarios: [myScenario],
 * });
 */
export function defineSuite(suite: ScenarioSuite): ScenarioSuite {
  return suite;
}
