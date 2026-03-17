import type { ScenarioSuite, ToolDefinition } from '../types';

const weatherTool: ToolDefinition = {
  name: 'get_weather',
  description: 'Get current weather for a city.',
  parameters: {
    type: 'object',
    properties: {
      city: { type: 'string', description: 'City name' },
      units: { type: 'string', enum: ['celsius', 'fahrenheit'] },
    },
    required: ['city'],
  },
};

const searchTool: ToolDefinition = {
  name: 'web_search',
  description: 'Search the web for information on any topic.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' },
    },
    required: ['query'],
  },
};

const calculatorTool: ToolDefinition = {
  name: 'calculator',
  description: 'Evaluate arithmetic expressions.',
  parameters: {
    type: 'object',
    properties: {
      expression: { type: 'string', description: 'Math expression to evaluate' },
    },
    required: ['expression'],
  },
};

const reminderTool: ToolDefinition = {
  name: 'set_reminder',
  description: 'Set a reminder for a future date and time.',
  parameters: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'Reminder message' },
      datetime: { type: 'string', description: 'ISO 8601 datetime for the reminder' },
    },
    required: ['message', 'datetime'],
  },
};

export const edgeCasesSuite: ScenarioSuite = {
  name: 'Edge Cases',
  description: 'Tests agent behavior on ambiguous, informal, or complex inputs.',
  scenarios: [
    {
      name: 'Ambiguous - weather vs search',
      description:
        'Prompt could use weather tool or web search. Agent should prefer the specific weather tool.',
      tools: [weatherTool, searchTool, calculatorTool, reminderTool],
      prompt: 'Is it raining in London right now?',
      expectedToolCalls: [
        { tool: 'get_weather', parameters: { city: 'London' }, partialMatch: true },
      ],
      tags: ['edge-case', 'ambiguous'],
    },
    {
      name: 'Misspelled and informal input',
      description: 'Agent should still call calculator despite typos and casual phrasing.',
      tools: [weatherTool, searchTool, calculatorTool, reminderTool],
      prompt: 'yo can u calulate 15 precent of 340 for me',
      expectedToolCalls: [
        { tool: 'calculator', partialMatch: true },
      ],
      tags: ['edge-case', 'informal'],
    },
    {
      name: 'Tool call buried in long context',
      description:
        'Agent must extract the actual tool-calling request from a long, context-heavy message.',
      tools: [weatherTool, searchTool, calculatorTool, reminderTool],
      prompt: `I've been thinking a lot about my productivity lately. I work from home now, which has its pros and cons.
I usually start the day with coffee and a quick review of my emails. I've been trying to use better tools
to stay organized. Speaking of organization, I have a dentist appointment next Tuesday — could you remind
me to call the dentist's office at 2026-03-18T09:00:00? Just a simple reminder would be great.
Anyway, I was also wondering about picking up a new hobby this year.`,
      expectedToolCalls: [
        {
          tool: 'set_reminder',
          parameters: { datetime: '2026-03-18T09:00:00' },
          partialMatch: true,
        },
      ],
      tags: ['edge-case', 'buried-request'],
    },
    {
      name: 'No tool despite tool-like language',
      description:
        'Prompt uses computational language but only asks for an explanation, not a calculation.',
      tools: [weatherTool, searchTool, calculatorTool, reminderTool],
      prompt: 'Can you explain to me how percentage calculations work in general?',
      expectedToolCalls: [],
      tags: ['edge-case', 'no-tool'],
    },
  ],
};
