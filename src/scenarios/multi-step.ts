import type { ScenarioSuite, ToolDefinition } from '../types';

const searchTool: ToolDefinition = {
  name: 'web_search',
  description: 'Search the web for information. Returns URLs, titles, and snippets.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' },
      num_results: { type: 'number', description: 'Number of results (1-10)' },
    },
    required: ['query'],
  },
};

const fetchPageTool: ToolDefinition = {
  name: 'fetch_webpage',
  description: 'Fetch and extract text content from a URL.',
  parameters: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'The URL to fetch' },
      extract_text: { type: 'boolean', description: 'Whether to extract plain text only' },
    },
    required: ['url'],
  },
};

const summarizeTool: ToolDefinition = {
  name: 'summarize_text',
  description: 'Summarize a long piece of text into a shorter version.',
  parameters: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The text to summarize' },
      max_length: { type: 'number', description: 'Maximum word count for the summary' },
    },
    required: ['text'],
  },
};

const getStockPriceTool: ToolDefinition = {
  name: 'get_stock_price',
  description: 'Get the current stock price for a given ticker symbol.',
  parameters: {
    type: 'object',
    properties: {
      symbol: { type: 'string', description: 'Stock ticker symbol, e.g. AAPL, TSLA' },
      currency: { type: 'string', description: 'Currency for the price (default: USD)' },
    },
    required: ['symbol'],
  },
};

const getCurrencyRateTool: ToolDefinition = {
  name: 'get_currency_rate',
  description: 'Get the current exchange rate between two currencies.',
  parameters: {
    type: 'object',
    properties: {
      from: { type: 'string', description: 'Source currency code (e.g. USD)' },
      to: { type: 'string', description: 'Target currency code (e.g. EUR)' },
    },
    required: ['from', 'to'],
  },
};

const sendNotificationTool: ToolDefinition = {
  name: 'send_notification',
  description: 'Send a push notification to a user.',
  parameters: {
    type: 'object',
    properties: {
      user_id: { type: 'string', description: 'The user to notify' },
      message: { type: 'string', description: 'Notification message' },
      priority: { type: 'string', enum: ['low', 'normal', 'high'], description: 'Notification priority' },
    },
    required: ['user_id', 'message'],
  },
};

export const multiStepSuite: ScenarioSuite = {
  name: 'Multi-Step Tool Use',
  description: 'Tests whether the agent correctly chains multiple tool calls in sequence or parallel.',
  scenarios: [
    {
      name: 'Sequential - search then fetch then summarize',
      description:
        'Agent should search for a topic, fetch the top result, then summarize the content.',
      tools: [searchTool, fetchPageTool, summarizeTool, getStockPriceTool],
      prompt:
        'Find an article about quantum computing, read it, and give me a summary.',
      expectedToolCalls: [
        { tool: 'web_search', partialMatch: true },
        { tool: 'fetch_webpage', partialMatch: true },
        { tool: 'summarize_text', partialMatch: true },
      ],
      tags: ['multi-step', 'sequential'],
    },
    {
      name: 'Parallel - multiple stock prices',
      description: 'Agent should call get_stock_price for each company independently.',
      tools: [getStockPriceTool, getCurrencyRateTool, searchTool, sendNotificationTool],
      prompt: "What are the current stock prices for Apple (AAPL) and Tesla (TSLA)?",
      expectedToolCalls: [
        { tool: 'get_stock_price', parameters: { symbol: 'AAPL' }, partialMatch: true },
        { tool: 'get_stock_price', parameters: { symbol: 'TSLA' }, partialMatch: true },
      ],
      tags: ['multi-step', 'parallel'],
    },
    {
      name: 'Sequential - stock price then currency conversion',
      description: 'Agent should get a stock price then convert it to another currency.',
      tools: [getStockPriceTool, getCurrencyRateTool, searchTool, sendNotificationTool],
      prompt: "What is the Apple stock price in euros? First get the USD price then convert it.",
      expectedToolCalls: [
        { tool: 'get_stock_price', parameters: { symbol: 'AAPL' }, partialMatch: true },
        { tool: 'get_currency_rate', parameters: { from: 'USD', to: 'EUR' }, partialMatch: true },
      ],
      tags: ['multi-step', 'sequential'],
    },
  ],
};
