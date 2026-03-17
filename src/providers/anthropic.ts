import Anthropic from '@anthropic-ai/sdk';
import type {
  LLMProvider,
  ChatRequest,
  ChatResponse,
  ToolCall,
  ToolDefinition,
} from '../types';
import { DEFAULT_RETRIES, DEFAULT_RETRY_DELAY } from '../types';

export interface AnthropicProviderConfig {
  apiKey: string;
  baseURL?: string;
  retries?: number;
  retryDelay?: number;
}

/**
 * Converts AgentLens ToolDefinition to Anthropic's tool input format.
 * Anthropic uses `input_schema` instead of `parameters`.
 */
function toAnthropicTool(tool: ToolDefinition): Anthropic.Tool {
  return {
    name: tool.name,
    description: tool.description,
    input_schema: {
      type: 'object',
      properties: tool.parameters.properties as Record<string, Anthropic.Tool.InputSchema['properties'] extends Record<string, infer V> ? V : never>,
      required: tool.parameters.required,
    },
  };
}

/**
 * Extracts ToolCall[] from Anthropic's content block array.
 */
function fromAnthropicResponse(
  content: Anthropic.Messages.ContentBlock[],
): ToolCall[] {
  const toolCalls: ToolCall[] = [];
  for (const block of content) {
    if (block.type === 'tool_use') {
      toolCalls.push({
        tool: block.name,
        parameters: block.input as Record<string, unknown>,
      });
    }
  }
  return toolCalls;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates an LLMProvider backed by Anthropic Claude.
 */
export function createAnthropicProvider(
  config: AnthropicProviderConfig,
): LLMProvider {
  const {
    apiKey,
    baseURL,
    retries = DEFAULT_RETRIES,
    retryDelay = DEFAULT_RETRY_DELAY,
  } = config;

  const client = new Anthropic({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });

  return {
    name: 'anthropic',

    async chat(request: ChatRequest): Promise<ChatResponse> {
      const anthropicTools = request.tools.map(toAnthropicTool);

      // Separate system messages from conversation messages
      const systemMessages = request.messages.filter((m) => m.role === 'system');
      const conversationMessages = request.messages.filter(
        (m) => m.role !== 'system',
      );

      const systemPrompt =
        systemMessages.length > 0
          ? systemMessages.map((m) => m.content).join('\n\n')
          : undefined;

      const messages: Anthropic.Messages.MessageParam[] = conversationMessages.map(
        (m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }),
      );

      let lastError: unknown;

      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const response = await client.messages.create({
            model: request.model,
            max_tokens: 4096,
            ...(systemPrompt ? { system: systemPrompt } : {}),
            messages,
            ...(anthropicTools.length > 0 ? { tools: anthropicTools } : {}),
          });

          const toolCalls = fromAnthropicResponse(response.content);
          const textContent = response.content
            .filter((b) => b.type === 'text')
            .map((b) => (b as Anthropic.Messages.TextBlock).text)
            .join('');

          return {
            toolCalls,
            content: textContent || undefined,
          };
        } catch (err) {
          lastError = err;
          if (attempt < retries) {
            await sleep(retryDelay * (attempt + 1));
          }
        }
      }

      throw lastError;
    },
  };
}
