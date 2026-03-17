import type {
  LLMProvider,
  ChatRequest,
  ChatResponse,
  ToolCall,
} from '../types';

export interface MockProviderConfig {
  /**
   * Map of pattern strings to the ToolCall[] responses to return.
   * Each pattern is tested as a substring match against the last user message.
   */
  patterns?: Record<string, ToolCall[]>;
  /** Returned when no pattern matches */
  defaultResponse?: ToolCall[];
  /** Optional display name for this provider instance */
  name?: string;
}

/**
 * Creates a mock LLM provider for deterministic testing.
 * Matches the last user message against configured string patterns
 * and returns the associated ToolCall array.
 */
export function createMockProvider(config: MockProviderConfig): LLMProvider {
  const { patterns = {}, defaultResponse = [], name = 'mock' } = config;

  return {
    name,
    async chat(request: ChatRequest): Promise<ChatResponse> {
      // Find the last user message to match against
      const userMessages = request.messages.filter((m) => m.role === 'user');
      const lastUserMessage = userMessages[userMessages.length - 1]?.content ?? '';

      // Test each pattern against the user message (substring match)
      for (const [pattern, toolCalls] of Object.entries(patterns)) {
        if (lastUserMessage.includes(pattern)) {
          return { toolCalls };
        }
      }

      return { toolCalls: defaultResponse };
    },
  };
}
