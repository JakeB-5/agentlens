/**
 * Basic AgentLens usage example.
 *
 * Run with: npx tsx examples/basic-usage.ts
 *
 * This example uses the mock provider (no API key needed).
 */
import {
  AgentLens,
  defineTool,
  defineScenario,
  defineSuite,
  createMockProvider,
} from '../src/index.js';

// Define tools
const weatherTool = defineTool({
  name: 'get_weather',
  description: 'Get current weather for a city',
  parameters: {
    type: 'object',
    properties: {
      city: { type: 'string', description: 'City name' },
      units: { type: 'string', enum: ['celsius', 'fahrenheit'], description: 'Temperature units' },
    },
    required: ['city'],
  },
});

const searchTool = defineTool({
  name: 'web_search',
  description: 'Search the web for information',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' },
    },
    required: ['query'],
  },
});

// Create a mock provider that simulates LLM responses
const mockProvider = createMockProvider({
  patterns: {
    'weather': [{ tool: 'get_weather', parameters: { city: 'Tokyo', units: 'celsius' } }],
    'search': [{ tool: 'web_search', parameters: { query: 'AI agent frameworks' } }],
  },
  defaultResponse: [],
});

// Define test scenarios
const suite = defineSuite({
  name: 'Basic Tool Usage Tests',
  scenarios: [
    defineScenario({
      name: 'Weather lookup',
      tools: [weatherTool, searchTool],
      prompt: 'What is the weather in Tokyo?',
      expectedToolCalls: [
        { tool: 'get_weather', parameters: { city: 'Tokyo' } },
      ],
    }),
    defineScenario({
      name: 'Web search',
      tools: [weatherTool, searchTool],
      prompt: 'Please search for AI agent frameworks',
      expectedToolCalls: [
        { tool: 'web_search', parameters: { query: 'AI agent frameworks' } },
      ],
    }),
    defineScenario({
      name: 'No tool needed',
      tools: [weatherTool, searchTool],
      prompt: 'Hello, how are you?',
      expectedToolCalls: [],
    }),
  ],
});

// Run evaluation
async function main() {
  const lens = new AgentLens({
    provider: mockProvider,
    model: 'mock',
  });

  console.log('Running AgentLens evaluation...\n');

  const results = await lens.runSuite(suite);

  // Print console report
  const report = lens.report(results, 'console');
  console.log(report);

  // Print JSON report
  console.log('\n--- JSON Report ---\n');
  const jsonReport = lens.report(results, 'json');
  console.log(jsonReport);
}

main().catch(console.error);
