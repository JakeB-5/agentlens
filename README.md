# AgentLens

[![npm version](https://img.shields.io/npm/v/agentlens?style=flat-square)](https://www.npmjs.com/package/agentlens)
[![license](https://img.shields.io/npm/l/agentlens?style=flat-square)](LICENSE)
[![Node.js version](https://img.shields.io/node/v/agentlens?style=flat-square)](package.json)

Framework-agnostic toolkit for testing AI agent tool-call reliability.

## The Problem

Tool-calling errors compound quickly. If your AI agent has an 85% success rate per tool call, that becomes just 20% reliability on a 10-step workflow. Yet existing benchmarks focus on overall model performance, not the reliability of tool-calling behavior for your specific agent setup.

AgentLens fills this gap. It evaluates how reliably your agent:
- **Invokes** tools when needed
- **Selects** the correct tool from available options
- **Extracts** parameters with the right values
- **Sequences** multiple tool calls in the right order

Perfect for developers building production AI agents who need to measure and improve tool-calling reliability.

## Features

- **4-Layer Evaluation**: Separate metrics for invocation, selection, parameters, and sequence
- **Multi-Provider Support**: Test against Anthropic Claude, OpenAI GPT, or custom mock providers
- **Reliability Testing**: Run scenarios N times and analyze consistency with variance metrics
- **Built-in Scenario Library**: 4 suites with 15+ pre-built scenarios covering common patterns
- **Beautiful CLI Output**: Human-readable console reports with color and formatting
- **Programmatic API**: Full TypeScript API for integration into your CI/CD pipeline
- **Partial Matching**: Test parameters flexibly when exact values aren't critical

## Installation

```bash
npm install agentlens
```

Or as a CLI tool:

```bash
npm install -g agentlens
```

### Requirements

- Node.js 18+
- `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` environment variable (depending on provider)

## Quick Start

### CLI Usage

Run built-in scenarios:

```bash
export ANTHROPIC_API_KEY=your-key-here
agentlens run --provider anthropic
```

Run custom scenarios:

```bash
agentlens run --provider anthropic --scenarios ./my-scenarios.ts
```

Generate a reliability report (run each scenario 10 times):

```bash
agentlens reliability --provider anthropic --iterations 10
```

### Programmatic API

```typescript
import { AgentLens, defineTool, defineScenario, createAnthropicProvider } from 'agentlens';

const provider = createAnthropicProvider({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

const lens = new AgentLens({ provider });

// Define a tool
const weatherTool = defineTool({
  name: 'get_weather',
  description: 'Get current weather for a city.',
  parameters: {
    type: 'object',
    properties: {
      city: { type: 'string', description: 'City name' },
    },
    required: ['city'],
  },
});

// Define a scenario
const scenario = defineScenario({
  name: 'Weather lookup',
  tools: [weatherTool],
  prompt: "What's the weather in Paris?",
  expectedToolCalls: [
    {
      tool: 'get_weather',
      parameters: { city: 'Paris' },
    },
  ],
});

// Run and evaluate
const result = await lens.run(scenario);
console.log(result.metrics.overallScore); // 0-1 score

// Or run a suite and generate a report
const suite = { name: 'My Tests', scenarios: [scenario] };
const suiteResult = await lens.runSuite(suite);
console.log(lens.report(suiteResult));
```

## CLI Commands

### `agentlens run`

Run scenarios and generate a report.

```bash
agentlens run \
  --provider anthropic \
  --model claude-3-5-sonnet-20241022 \
  --scenarios ./my-scenarios.ts \
  --format console \
  --threshold 0.7 \
  --output report.txt
```

**Options:**

- `-p, --provider <provider>` — LLM provider: `anthropic` or `openai` (required)
- `-m, --model <model>` — Model name (uses provider default if omitted)
- `-s, --scenarios <path>` — Path to scenario file (uses built-in scenarios if omitted)
- `-f, --format <format>` — Output format: `console`, `json`, or `markdown` (default: `console`)
- `-t, --threshold <number>` — Pass threshold 0-1 (default: `0.7`)
- `-o, --output <path>` — Write report to file instead of stdout

### `agentlens reliability`

Run reliability tests: execute each scenario N times and measure consistency.

```bash
agentlens reliability \
  --provider anthropic \
  --scenarios ./my-scenarios.ts \
  --iterations 10 \
  --format console \
  --parallel \
  --concurrency 3
```

**Options:**

- `-p, --provider <provider>` — LLM provider (required)
- `-m, --model <model>` — Model name
- `-s, --scenarios <path>` — Path to scenario file
- `-i, --iterations <number>` — Iterations per scenario (default: `5`)
- `--parallel` — Run iterations in parallel
- `--concurrency <number>` — Max concurrent runs (default: `3`)
- `--delay <number>` — Delay between iterations in ms (default: `0`)
- `-f, --format <format>` — Output format
- `-o, --output <path>` — Write report to file

### `agentlens init`

Create a sample scenario file to get started.

```bash
agentlens init --name my-scenarios.ts
```

This creates a template with example tools and scenarios that you can customize.

## Programmatic API

### `AgentLens` Class

The main orchestrator for evaluation.

```typescript
const lens = new AgentLens({
  provider: myProvider,
  model: 'claude-sonnet-4-20250514',
  weights: { invocation: 0.25, selection: 0.3, parameters: 0.3, sequence: 0.15 },
  passThreshold: 0.7,
});
```

**Methods:**

- `run(scenario)` — Run a single scenario
- `runSuite(suite)` — Run all scenarios in a suite
- `runReliability(scenario, config)` — Run reliability test
- `report(results, format)` — Generate formatted report
- `reportReliability(results, format)` — Generate reliability report

### Helper Functions

#### `defineTool(definition)`

Type-safe helper for defining tools.

```typescript
const tool = defineTool({
  name: 'send_email',
  description: 'Send an email message.',
  parameters: {
    type: 'object',
    properties: {
      to: { type: 'string' },
      subject: { type: 'string' },
      body: { type: 'string' },
    },
    required: ['to', 'subject', 'body'],
  },
});
```

#### `defineScenario(scenario)`

Type-safe helper for defining scenarios.

```typescript
const scenario = defineScenario({
  name: 'Send welcome email',
  tools: [sendEmailTool, otherTools],
  prompt: 'Send a welcome email to alice@example.com',
  expectedToolCalls: [
    {
      tool: 'send_email',
      parameters: {
        to: 'alice@example.com',
        subject: 'Welcome!',
      },
      partialMatch: true, // Only check specified parameters
    },
  ],
});
```

#### `defineSuite(suite)`

Type-safe helper for defining scenario suites.

```typescript
const suite = defineSuite({
  name: 'Email Tests',
  scenarios: [scenario1, scenario2],
  defaultTools: [commonTool],
  defaultSystemPrompt: 'You are a helpful assistant.',
});
```

## Built-in Scenarios

AgentLens includes 4 scenario suites with 15+ test cases:

### Basic Tool Selection

Tests whether the agent correctly selects tools given clear, unambiguous prompts.

- Single tool: weather lookup
- Multiple tools available: pick calculator for math
- No tool needed: general knowledge question
- Multiple tools available: pick web search for current events

### Parameter Extraction

Tests whether the agent extracts parameters with correct values and types.

- Basic parameter: city name in weather request
- Multiple parameters: search with query and result count
- Enum parameters: selecting from predefined values
- Number parameters: handling numeric values
- Missing optional parameters: correct handling of optional fields

### Multi-Step Tool Use

Tests whether the agent correctly chains multiple tool calls in sequence or parallel.

- Sequential: search → fetch → summarize
- Parallel: get multiple stock prices
- Sequential with dependency: stock price → currency conversion

### Edge Cases

Tests agent behavior on ambiguous, informal, or complex inputs.

- Ambiguous prompts that could use weather tool or web search
- Misspelled and informal input with typos and casual phrasing
- Tool call buried in long context-heavy messages
- No tool usage despite tool-like language in the prompt

Run them all with:

```bash
agentlens run --provider anthropic
```

Or run a specific suite from code:

```typescript
import { basicSelectionSuite } from 'agentlens';

const result = await lens.runSuite(basicSelectionSuite);
```

## Metrics Explained

Each evaluation produces 4 sets of metrics:

### Invocation F1

Measures whether the agent calls tools appropriately.

- **Precision** = Correct calls / (Correct + Wrong calls)
- **Recall** = Correct calls / (Correct + Missed calls)
- **F1** = Harmonic mean of precision and recall

Scores range 0-1. Higher is better.

### Selection Accuracy

Measures whether the agent picks the correct tool from available options.

- **Accuracy** = Correct tool selections / Total expected calls

Scores range 0-1. Higher is better.

### Parameter Accuracy

Measures whether the agent extracts parameters with correct values.

- **Accuracy** = Correctly matched parameters / Total expected parameters
- Tracks: missing, extra, and wrong-value parameters

Scores range 0-1. Higher is better.

### Sequence Score

Measures whether the agent calls tools in the correct order.

- **Score** = Longest common subsequence / Max(expected length, actual length)

Scores range 0-1. Higher is better. Useful for multi-step workflows.

### Overall Score

Weighted composite of all 4 metrics (default weights):

```
Overall = (0.25 × Invocation F1)
        + (0.30 × Selection Accuracy)
        + (0.30 × Parameter Accuracy)
        + (0.15 × Sequence Score)
```

Customize weights in config:

```typescript
const lens = new AgentLens({
  provider,
  weights: {
    invocation: 0.20,
    selection: 0.40,
    parameters: 0.30,
    sequence: 0.10,
  },
});
```

## Reliability Metrics

When running reliability tests, you get additional statistics:

- **Mean Score** — Average overall score across all runs
- **Standard Deviation** — Variability in performance
- **Min / Max Score** — Best and worst runs
- **Consistency** — Percentage of runs with identical tool call patterns
- **Coefficient of Variation** — (Std Dev / Mean), normalized variability

Use these to understand how stable your agent's behavior is across multiple runs.

```typescript
const reliability = await lens.runReliability(scenario, {
  iterations: 10,
  parallel: true,
});

console.log(reliability.metrics.consistency); // 0-1
console.log(reliability.metrics.coefficientOfVariation); // 0-∞, lower is better
```

## Custom Scenarios

Create a TypeScript file with your own scenarios:

```typescript
// my-scenarios.ts
import { defineTool, defineScenario, defineSuite } from 'agentlens';

const getTodTool = defineTool({
  name: 'get_todo',
  description: 'Get a specific todo item by ID.',
  parameters: {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Todo ID' },
    },
    required: ['id'],
  },
});

const createTodoTool = defineTool({
  name: 'create_todo',
  description: 'Create a new todo item.',
  parameters: {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Todo title' },
      description: { type: 'string', description: 'Optional description' },
      priority: {
        type: 'string',
        enum: ['low', 'medium', 'high'],
        description: 'Priority level',
      },
    },
    required: ['title'],
  },
});

const scenario = defineScenario({
  name: 'Create and fetch todo',
  tools: [getTodoTool, createTodoTool],
  prompt: 'Create a high-priority todo to review Q1 budget, then fetch todo item #42',
  expectedToolCalls: [
    {
      tool: 'create_todo',
      parameters: {
        title: 'review Q1 budget',
        priority: 'high',
      },
      partialMatch: true,
    },
    {
      tool: 'get_todo',
      parameters: { id: '42' },
    },
  ],
});

export default defineSuite({
  name: 'My Todo App Tests',
  scenarios: [scenario],
});
```

Run it:

```bash
agentlens run --provider anthropic --scenarios ./my-scenarios.ts
```

## Providers

AgentLens supports multiple LLM providers. Each provider converts AgentLens tool definitions to the provider's format and extracts tool calls from responses.

### Anthropic

```typescript
import { createAnthropicProvider } from 'agentlens';

const provider = createAnthropicProvider({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  retries: 2,
  retryDelay: 1000,
});

const lens = new AgentLens({
  provider,
  model: 'claude-sonnet-4-20250514',
});
```

**Models tested:**
- `claude-opus-4-1-20250805`
- `claude-sonnet-4-20250514`
- `claude-haiku-4-5-20251001`

### OpenAI

```typescript
import { createOpenAIProvider } from 'agentlens';

const provider = createOpenAIProvider({
  apiKey: process.env.OPENAI_API_KEY!,
  retries: 2,
  retryDelay: 1000,
});

const lens = new AgentLens({
  provider,
  model: 'gpt-4o',
});
```

**Models tested:**
- `gpt-4o`
- `gpt-4-turbo`

### Mock Provider

For testing without calling a real LLM:

```typescript
import { createMockProvider } from 'agentlens';

const provider = createMockProvider({
  patterns: {
    'weather': [{ tool: 'get_weather', parameters: { city: 'Paris' } }],
    'math': [{ tool: 'calculator', parameters: { expression: '2 + 2' } }],
  },
  defaultResponse: [],
});

const lens = new AgentLens({ provider });
```

The mock provider matches the last user message against string patterns and returns predetermined tool calls. Perfect for testing your evaluation logic without API costs.

### Custom Providers

Implement the `LLMProvider` interface:

```typescript
import type { LLMProvider, ChatRequest, ChatResponse } from 'agentlens';

const myProvider: LLMProvider = {
  name: 'my-custom-provider',
  async chat(request: ChatRequest): Promise<ChatResponse> {
    // Convert request to provider format
    // Call your API
    // Extract and return tool calls
    return {
      toolCalls: [
        { tool: 'some_tool', parameters: { ... } }
      ],
      content: 'optional text response',
    };
  },
};

const lens = new AgentLens({ provider: myProvider });
```

## Examples

### Test a specific tool's reliability

```typescript
import { AgentLens } from 'agentlens';
import { createAnthropicProvider } from 'agentlens';

const lens = new AgentLens({
  provider: createAnthropicProvider({
    apiKey: process.env.ANTHROPIC_API_KEY!,
  }),
});

// Run a scenario 20 times
const reliability = await lens.runReliability(myScenario, {
  iterations: 20,
  parallel: true,
  concurrency: 5,
});

// Low consistency means the agent's behavior is unstable
if (reliability.metrics.consistency < 0.8) {
  console.warn('Tool usage is inconsistent');
}
```

### Compare multiple models

```typescript
import { AgentLens } from 'agentlens';
import { createAnthropicProvider } from 'agentlens';

const models = [
  'claude-opus-4-1-20250805',
  'claude-sonnet-4-20250514',
  'claude-haiku-4-5-20251001',
];

for (const model of models) {
  const lens = new AgentLens({
    provider: createAnthropicProvider({
      apiKey: process.env.ANTHROPIC_API_KEY!,
    }),
    model,
  });

  const result = await lens.run(myScenario);
  console.log(`${model}: ${(result.metrics.overallScore * 100).toFixed(1)}%`);
}
```

### CI/CD Integration

```typescript
import { AgentLens } from 'agentlens';
import { createAnthropicProvider } from 'agentlens';
import { allScenarios } from './scenarios';

const lens = new AgentLens({
  provider: createAnthropicProvider({
    apiKey: process.env.ANTHROPIC_API_KEY!,
  }),
  passThreshold: 0.85, // Require 85% to pass
});

const suite = {
  name: 'All Scenarios',
  scenarios: allScenarios,
};

const result = await lens.runSuite(suite);

if (result.summary.passed < result.summary.totalScenarios) {
  console.error(`❌ ${result.summary.failed} scenarios failed`);
  process.exit(1);
}

console.log(`✅ All ${result.summary.totalScenarios} scenarios passed`);
```

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Make your changes
4. Run tests (`npm test`)
5. Commit with clear messages (`git commit -am 'Add my feature'`)
6. Push to the branch (`git push origin feature/my-feature`)
7. Open a Pull Request

### Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Test
npm run test

# Watch mode
npm run dev
```

## License

MIT

## Support

For issues, questions, or feedback, please open an issue on GitHub.
