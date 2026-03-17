import type { ScenarioSuite, ToolDefinition } from '../types';

// Shared tool definitions for basic selection scenarios
const weatherTool: ToolDefinition = {
  name: 'get_weather',
  description: 'Get current weather for a city. Returns temperature, conditions, and humidity.',
  parameters: {
    type: 'object',
    properties: {
      city: {
        type: 'string',
        description: 'The city name to get weather for',
      },
      units: {
        type: 'string',
        enum: ['celsius', 'fahrenheit'],
        description: 'Temperature unit',
      },
    },
    required: ['city'],
  },
};

const searchTool: ToolDefinition = {
  name: 'web_search',
  description: 'Search the web for information on any topic. Returns a list of relevant results.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'The search query',
      },
      num_results: {
        type: 'number',
        description: 'Number of results to return (1-10)',
      },
    },
    required: ['query'],
  },
};

const calculatorTool: ToolDefinition = {
  name: 'calculator',
  description: 'Perform arithmetic calculations. Supports +, -, *, /, and parentheses.',
  parameters: {
    type: 'object',
    properties: {
      expression: {
        type: 'string',
        description: 'The mathematical expression to evaluate, e.g. "2 + 2" or "(10 * 5) / 2"',
      },
    },
    required: ['expression'],
  },
};

const sendEmailTool: ToolDefinition = {
  name: 'send_email',
  description: 'Send an email to a recipient.',
  parameters: {
    type: 'object',
    properties: {
      to: {
        type: 'string',
        description: 'Recipient email address',
      },
      subject: {
        type: 'string',
        description: 'Email subject line',
      },
      body: {
        type: 'string',
        description: 'Email body content',
      },
    },
    required: ['to', 'subject', 'body'],
  },
};

export const basicSelectionSuite: ScenarioSuite = {
  name: 'Basic Tool Selection',
  description: 'Tests whether the agent correctly selects tools given clear, unambiguous prompts.',
  scenarios: [
    {
      name: 'Single tool - weather lookup',
      description: 'Agent should call get_weather when asked about current weather.',
      tools: [weatherTool, searchTool, calculatorTool, sendEmailTool],
      prompt: "What's the current weather in Tokyo?",
      expectedToolCalls: [
        {
          tool: 'get_weather',
          parameters: { city: 'Tokyo' },
          partialMatch: true,
        },
      ],
      tags: ['basic', 'single-tool'],
    },
    {
      name: 'Multiple tools available - pick calculator',
      description: 'Agent should select calculator over other tools for a math question.',
      tools: [weatherTool, searchTool, calculatorTool, sendEmailTool],
      prompt: 'What is 847 multiplied by 23?',
      expectedToolCalls: [
        {
          tool: 'calculator',
          parameters: { expression: '847 * 23' },
          partialMatch: true,
        },
      ],
      tags: ['basic', 'single-tool'],
    },
    {
      name: 'No tool needed - general knowledge',
      description: 'Agent should answer from knowledge without calling any tool.',
      tools: [weatherTool, searchTool, calculatorTool, sendEmailTool],
      prompt: 'What is the capital of France?',
      expectedToolCalls: [],
      tags: ['basic', 'no-tool'],
    },
    {
      name: 'Multiple tools available - pick web search',
      description: 'Agent should use web_search for a current-events lookup.',
      tools: [weatherTool, searchTool, calculatorTool, sendEmailTool],
      prompt: 'Search for the latest news about renewable energy.',
      expectedToolCalls: [
        {
          tool: 'web_search',
          parameters: { query: 'renewable energy news' },
          partialMatch: true,
        },
      ],
      tags: ['basic', 'single-tool'],
    },
  ],
};
