import OpenAI from 'openai';
import type {
  LLMProvider,
  ChatRequest,
  ChatResponse,
  ToolCall,
  ToolDefinition,
} from '../types';
import { DEFAULT_RETRIES, DEFAULT_RETRY_DELAY } from '../types';

export interface OpenAIProviderConfig {
  apiKey: string;
  baseURL?: string;
  retries?: number;
  retryDelay?: number;
}

/**
 * Converts AgentLens ToolDefinition to OpenAI's function calling format.
 */
function toOpenAITool(tool: ToolDefinition): OpenAI.Chat.Completions.ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: 'object',
        properties: tool.parameters.properties,
        required: tool.parameters.required ?? [],
      },
    },
  };
}

/**
 * Extracts ToolCall[] from OpenAI's chat completion response.
 * Arguments are stored as a JSON string and must be parsed.
 */
function fromOpenAIResponse(
  choices: OpenAI.Chat.Completions.ChatCompletion['choices'],
): ToolCall[] {
  const toolCalls: ToolCall[] = [];
  const message = choices[0]?.message;
  if (!message?.tool_calls) return toolCalls;

  for (const tc of message.tool_calls) {
    if (tc.type !== 'function') continue;
    let parameters: Record<string, unknown> = {};
    try {
      parameters = JSON.parse(tc.function.arguments) as Record<string, unknown>;
    } catch {
      // Malformed JSON — treat as empty parameters
    }
    toolCalls.push({
      tool: tc.function.name,
      parameters,
    });
  }

  return toolCalls;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates an LLMProvider backed by OpenAI's chat completions API.
 */
export function createOpenAIProvider(
  config: OpenAIProviderConfig,
): LLMProvider {
  const {
    apiKey,
    baseURL,
    retries = DEFAULT_RETRIES,
    retryDelay = DEFAULT_RETRY_DELAY,
  } = config;

  const client = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });

  return {
    name: 'openai',

    async chat(request: ChatRequest): Promise<ChatResponse> {
      const openAITools = request.tools.map(toOpenAITool);

      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] =
        request.messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

      let lastError: unknown;

      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const response = await client.chat.completions.create({
            model: request.model,
            messages,
            ...(openAITools.length > 0
              ? { tools: openAITools, tool_choice: 'auto' }
              : {}),
          });

          const toolCalls = fromOpenAIResponse(response.choices);
          const textContent = response.choices[0]?.message?.content ?? undefined;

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
