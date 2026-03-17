import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createOpenAIProvider } from '../../src/providers/openai';

// ---------------------------------------------------------------------------
// Mock the OpenAI SDK to prevent real API calls
// ---------------------------------------------------------------------------

vi.mock('openai', () => {
  const MockOpenAI = vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          id: 'chatcmpl-mock',
          object: 'chat.completion',
          created: 1700000000,
          model: 'gpt-4o',
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: null, tool_calls: null },
              finish_reason: 'stop',
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
      },
    },
  }));
  return { default: MockOpenAI };
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createOpenAIProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('name property is "openai"', () => {
    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    expect(provider.name).toBe('openai');
  });

  it('provider creation with valid config does not throw', () => {
    expect(() => createOpenAIProvider({ apiKey: 'test-key' })).not.toThrow();
  });

  it('provider creation with all options does not throw', () => {
    expect(() =>
      createOpenAIProvider({
        apiKey: 'test-key',
        baseURL: 'https://custom.openai.example.com/v1',
        retries: 3,
        retryDelay: 1000,
      }),
    ).not.toThrow();
  });

  it('has a chat() method', () => {
    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    expect(typeof provider.chat).toBe('function');
  });

  it('chat() returns an object with toolCalls array when no tool_calls in response', async () => {
    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'Hello' }],
      tools: [],
    });
    expect(response).toHaveProperty('toolCalls');
    expect(Array.isArray(response.toolCalls)).toBe(true);
    expect(response.toolCalls).toHaveLength(0);
  });

  it('chat() maps tool_calls response to ToolCall[]', async () => {
    const OpenAI = (await import('openai')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      id: 'chatcmpl-mock',
      object: 'chat.completion',
      created: 1700000000,
      model: 'gpt-4o',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_abc',
                type: 'function',
                function: {
                  name: 'search',
                  arguments: JSON.stringify({ query: 'test query' }),
                },
              },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
      usage: { prompt_tokens: 20, completion_tokens: 15, total_tokens: 35 },
    });
    OpenAI.mockImplementationOnce(() => ({
      chat: { completions: { create: mockCreate } },
    }));

    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'Search for something' }],
      tools: [
        {
          name: 'search',
          description: 'Search tool',
          parameters: {
            type: 'object',
            properties: { query: { type: 'string', description: 'Query string' } },
            required: ['query'],
          },
        },
      ],
    });

    expect(response.toolCalls).toHaveLength(1);
    expect(response.toolCalls[0].tool).toBe('search');
    expect(response.toolCalls[0].parameters).toEqual({ query: 'test query' });
  });

  it('chat() handles malformed JSON in tool call arguments gracefully', async () => {
    const OpenAI = (await import('openai')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      id: 'chatcmpl-mock',
      object: 'chat.completion',
      created: 1700000000,
      model: 'gpt-4o',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_bad',
                type: 'function',
                function: { name: 'broken_tool', arguments: '{invalid json' },
              },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    OpenAI.mockImplementationOnce(() => ({
      chat: { completions: { create: mockCreate } },
    }));

    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    // Should not throw; malformed JSON yields empty parameters
    const response = await provider.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'Test' }],
      tools: [],
    });
    expect(response.toolCalls).toHaveLength(1);
    expect(response.toolCalls[0].tool).toBe('broken_tool');
    expect(response.toolCalls[0].parameters).toEqual({});
  });

  it('chat() returns text content when message has content', async () => {
    const OpenAI = (await import('openai')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      id: 'chatcmpl-mock',
      object: 'chat.completion',
      created: 1700000000,
      model: 'gpt-4o',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: 'This is a text response.',
            tool_calls: null,
          },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    });
    OpenAI.mockImplementationOnce(() => ({
      chat: { completions: { create: mockCreate } },
    }));

    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'Say hello' }],
      tools: [],
    });
    expect(response.content).toBe('This is a text response.');
    expect(response.toolCalls).toHaveLength(0);
  });

  it('chat() sends tools in request when tools are provided', async () => {
    const OpenAI = (await import('openai')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      id: 'chatcmpl-mock',
      object: 'chat.completion',
      created: 1700000000,
      model: 'gpt-4o',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: null, tool_calls: null },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
    OpenAI.mockImplementationOnce(() => ({
      chat: { completions: { create: mockCreate } },
    }));

    const provider = createOpenAIProvider({ apiKey: 'test-key' });
    await provider.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'Use a tool' }],
      tools: [
        {
          name: 'calculator',
          description: 'Calculate math',
          parameters: {
            type: 'object',
            properties: { expression: { type: 'string', description: 'Math expression' } },
            required: ['expression'],
          },
        },
      ],
    });

    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    expect(callArgs.tools).toBeDefined();
    expect(callArgs.tools).toHaveLength(1);
    expect(callArgs.tools[0].type).toBe('function');
    expect(callArgs.tools[0].function.name).toBe('calculator');
    expect(callArgs.tool_choice).toBe('auto');
  });
});
