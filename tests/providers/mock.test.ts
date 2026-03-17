import { describe, it, expect } from 'vitest';
import { createMockProvider } from '../../src/providers/mock';
import type { ChatRequest, ToolCall } from '../../src/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRequest(lastUserMessage: string): ChatRequest {
  return {
    model: 'test-model',
    messages: [{ role: 'user', content: lastUserMessage }],
    tools: [],
  };
}

const searchCall: ToolCall[] = [{ tool: 'search', parameters: { query: 'hello' } }];
const readCall: ToolCall[] = [{ tool: 'read_file', parameters: { path: '/tmp/test.txt' } }];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createMockProvider', () => {
  it('name property defaults to "mock"', () => {
    const provider = createMockProvider({});
    expect(provider.name).toBe('mock');
  });

  it('name property uses provided name', () => {
    const provider = createMockProvider({ name: 'custom-mock' });
    expect(provider.name).toBe('custom-mock');
  });

  it('returns matching toolCalls for matching pattern', async () => {
    const provider = createMockProvider({
      patterns: { 'search for': searchCall },
    });
    const response = await provider.chat(makeRequest('please search for documents'));
    expect(response.toolCalls).toEqual(searchCall);
  });

  it('returns defaultResponse when no pattern matches', async () => {
    const provider = createMockProvider({
      patterns: { 'search for': searchCall },
      defaultResponse: readCall,
    });
    const response = await provider.chat(makeRequest('do something unrelated'));
    expect(response.toolCalls).toEqual(readCall);
  });

  it('returns empty toolCalls when no match and no default', async () => {
    const provider = createMockProvider({
      patterns: { 'search for': searchCall },
    });
    const response = await provider.chat(makeRequest('something completely different'));
    expect(response.toolCalls).toEqual([]);
  });

  it('first matching pattern wins when multiple patterns match', async () => {
    // Object.entries order is insertion order for string keys
    const provider = createMockProvider({
      patterns: {
        'search': searchCall,
        'search for': readCall,
      },
    });
    // Both patterns match; "search" is first → should get searchCall
    const response = await provider.chat(makeRequest('search for files'));
    expect(response.toolCalls).toEqual(searchCall);
  });

  it('handles multiple patterns and selects correct one', async () => {
    const provider = createMockProvider({
      patterns: {
        'read file': readCall,
        'search query': searchCall,
      },
      defaultResponse: [],
    });

    const searchResponse = await provider.chat(makeRequest('please search query the db'));
    expect(searchResponse.toolCalls).toEqual(searchCall);

    const readResponse = await provider.chat(makeRequest('please read file now'));
    expect(readResponse.toolCalls).toEqual(readCall);
  });

  it('uses the last user message for pattern matching', async () => {
    const provider = createMockProvider({
      patterns: { 'final': searchCall },
      defaultResponse: [],
    });
    const request: ChatRequest = {
      model: 'test-model',
      messages: [
        { role: 'user', content: 'first message' },
        { role: 'assistant', content: 'response' },
        { role: 'user', content: 'final request' },
      ],
      tools: [],
    };
    const response = await provider.chat(request);
    expect(response.toolCalls).toEqual(searchCall);
  });

  it('returns empty toolCalls when no messages present', async () => {
    const provider = createMockProvider({
      patterns: { 'search': searchCall },
      defaultResponse: [],
    });
    const request: ChatRequest = {
      model: 'test-model',
      messages: [],
      tools: [],
    };
    const response = await provider.chat(request);
    expect(response.toolCalls).toEqual([]);
  });

  it('works with empty patterns config', async () => {
    const provider = createMockProvider({ defaultResponse: readCall });
    const response = await provider.chat(makeRequest('anything'));
    expect(response.toolCalls).toEqual(readCall);
  });
});
