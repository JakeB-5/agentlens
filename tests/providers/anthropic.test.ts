import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAnthropicProvider } from '../../src/providers/anthropic';

// ---------------------------------------------------------------------------
// Mock the Anthropic SDK to prevent real API calls
// ---------------------------------------------------------------------------

vi.mock('@anthropic-ai/sdk', () => {
  const MockAnthropic = vi.fn().mockImplementation(() => ({
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [],
        id: 'msg_mock',
        model: 'claude-test',
        role: 'assistant',
        stop_reason: 'end_turn',
        type: 'message',
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
    },
  }));
  return { default: MockAnthropic };
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createAnthropicProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('name property is "anthropic"', () => {
    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    expect(provider.name).toBe('anthropic');
  });

  it('provider creation with valid config does not throw', () => {
    expect(() => createAnthropicProvider({ apiKey: 'test-key' })).not.toThrow();
  });

  it('provider creation with all options does not throw', () => {
    expect(() =>
      createAnthropicProvider({
        apiKey: 'test-key',
        baseURL: 'https://custom.api.example.com',
        retries: 2,
        retryDelay: 500,
      }),
    ).not.toThrow();
  });

  it('has a chat() method', () => {
    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    expect(typeof provider.chat).toBe('function');
  });

  it('chat() returns an object with toolCalls array (no tools in request)', async () => {
    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'Hello' }],
      tools: [],
    });
    expect(response).toHaveProperty('toolCalls');
    expect(Array.isArray(response.toolCalls)).toBe(true);
  });

  it('chat() with tool_use blocks returns mapped ToolCall objects', async () => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      content: [
        {
          type: 'tool_use',
          id: 'toolu_01',
          name: 'search',
          input: { query: 'hello world' },
        },
      ],
      id: 'msg_mock',
      model: 'claude-test',
      role: 'assistant',
      stop_reason: 'tool_use',
      type: 'message',
      usage: { input_tokens: 20, output_tokens: 15 },
    });
    Anthropic.mockImplementationOnce(() => ({ messages: { create: mockCreate } }));

    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'Search for hello' }],
      tools: [
        {
          name: 'search',
          description: 'Search tool',
          parameters: {
            type: 'object',
            properties: { query: { type: 'string', description: 'Query' } },
            required: ['query'],
          },
        },
      ],
    });
    expect(response.toolCalls).toHaveLength(1);
    expect(response.toolCalls[0].tool).toBe('search');
    expect(response.toolCalls[0].parameters).toEqual({ query: 'hello world' });
  });

  it('chat() with system message separates it from conversation messages', async () => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      content: [],
      id: 'msg_mock',
      model: 'claude-test',
      role: 'assistant',
      stop_reason: 'end_turn',
      type: 'message',
      usage: { input_tokens: 10, output_tokens: 0 },
    });
    Anthropic.mockImplementationOnce(() => ({ messages: { create: mockCreate } }));

    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    await provider.chat({
      model: 'claude-3-haiku-20240307',
      messages: [
        { role: 'system', content: 'You are a helpful assistant.' },
        { role: 'user', content: 'Hello' },
      ],
      tools: [],
    });

    expect(mockCreate).toHaveBeenCalledOnce();
    const callArgs = mockCreate.mock.calls[0][0];
    // System message should be passed as `system` param, not in messages array
    expect(callArgs.system).toBe('You are a helpful assistant.');
    expect(callArgs.messages.every((m: { role: string }) => m.role !== 'system')).toBe(true);
  });

  it('chat() with text content block returns content string', async () => {
    const Anthropic = (await import('@anthropic-ai/sdk')).default as ReturnType<typeof vi.fn>;
    const mockCreate = vi.fn().mockResolvedValue({
      content: [{ type: 'text', text: 'Hello, how can I help?' }],
      id: 'msg_mock',
      model: 'claude-test',
      role: 'assistant',
      stop_reason: 'end_turn',
      type: 'message',
      usage: { input_tokens: 10, output_tokens: 10 },
    });
    Anthropic.mockImplementationOnce(() => ({ messages: { create: mockCreate } }));

    const provider = createAnthropicProvider({ apiKey: 'test-key' });
    const response = await provider.chat({
      model: 'claude-3-haiku-20240307',
      messages: [{ role: 'user', content: 'Hi' }],
      tools: [],
    });
    expect(response.content).toBe('Hello, how can I help?');
    expect(response.toolCalls).toHaveLength(0);
  });
});
