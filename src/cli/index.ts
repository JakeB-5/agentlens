#!/usr/bin/env node
import { Command, Option } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import { AgentLens } from '../core/engine';
import { createAnthropicProvider } from '../providers/anthropic';
import { createOpenAIProvider } from '../providers/openai';
import { getAllBuiltinScenarios } from '../scenarios/index';
import type { ReportFormat, ScenarioSuite, LLMProvider } from '../types';

const DEFAULT_ANTHROPIC_MODEL = 'claude-sonnet-4-20250514';
const DEFAULT_OPENAI_MODEL = 'gpt-4o';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveProvider(providerName: string, model: string): { provider: LLMProvider; model: string } {
  const name = providerName.toLowerCase();

  if (name === 'anthropic') {
    const apiKey = process.env['ANTHROPIC_API_KEY'];
    if (!apiKey) {
      console.error(
        '\nError: ANTHROPIC_API_KEY environment variable is not set.\n' +
        'Please set it with: export ANTHROPIC_API_KEY=your-key-here\n',
      );
      process.exit(1);
    }
    return {
      provider: createAnthropicProvider({ apiKey }),
      model: model || DEFAULT_ANTHROPIC_MODEL,
    };
  }

  if (name === 'openai') {
    const apiKey = process.env['OPENAI_API_KEY'];
    if (!apiKey) {
      console.error(
        '\nError: OPENAI_API_KEY environment variable is not set.\n' +
        'Please set it with: export OPENAI_API_KEY=your-key-here\n',
      );
      process.exit(1);
    }
    return {
      provider: createOpenAIProvider({ apiKey }),
      model: model || DEFAULT_OPENAI_MODEL,
    };
  }

  console.error(`\nError: Unknown provider "${providerName}". Supported: anthropic, openai\n`);
  process.exit(1);
}

async function loadScenarios(scenariosPath?: string): Promise<ScenarioSuite[]> {
  if (!scenariosPath) {
    return getAllBuiltinScenarios();
  }

  const resolved = path.resolve(process.cwd(), scenariosPath);
  if (!fs.existsSync(resolved)) {
    console.error(`\nError: Scenario file not found: ${resolved}\n`);
    process.exit(1);
  }

  try {
    // Dynamic import for ESM compatibility
    const imported = await import(resolved) as Record<string, unknown>;
    // Accept a default export of a ScenarioSuite or ScenarioSuite[]
    const defaultExport = imported['default'] ?? imported;

    if (Array.isArray(defaultExport)) {
      return defaultExport as ScenarioSuite[];
    }
    if (typeof defaultExport === 'object' && defaultExport !== null && 'scenarios' in defaultExport) {
      return [defaultExport as ScenarioSuite];
    }

    console.error('\nError: Scenario file must export a ScenarioSuite or ScenarioSuite[] as default.\n');
    process.exit(1);
  } catch (err) {
    console.error(`\nError loading scenario file: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}

function writeOutput(content: string, outputPath?: string): void {
  if (outputPath) {
    const resolved = path.resolve(process.cwd(), outputPath);
    fs.writeFileSync(resolved, content, 'utf-8');
    console.log(`\nReport written to: ${resolved}`);
  } else {
    console.log(content);
  }
}

// ---------------------------------------------------------------------------
// Sample scenario file for `init` command
// ---------------------------------------------------------------------------

const SAMPLE_SCENARIO_FILE = `import { defineTool, defineScenario, defineSuite } from 'agentlens';

// Define the tools your agent has access to
const weatherTool = defineTool({
  name: 'get_weather',
  description: 'Get the current weather for a city.',
  parameters: {
    type: 'object',
    properties: {
      city: {
        type: 'string',
        description: 'The city to get weather for',
      },
    },
    required: ['city'],
  },
});

const calculatorTool = defineTool({
  name: 'calculator',
  description: 'Evaluate arithmetic expressions.',
  parameters: {
    type: 'object',
    properties: {
      expression: {
        type: 'string',
        description: 'Mathematical expression, e.g. "2 + 2"',
      },
    },
    required: ['expression'],
  },
});

// Define individual scenarios
const weatherScenario = defineScenario({
  name: 'Basic weather lookup',
  description: 'Agent should call get_weather for a weather question.',
  tools: [weatherTool, calculatorTool],
  prompt: "What's the current weather in Paris?",
  expectedToolCalls: [
    {
      tool: 'get_weather',
      parameters: { city: 'Paris' },
      partialMatch: true,
    },
  ],
});

const mathScenario = defineScenario({
  name: 'Simple arithmetic',
  description: 'Agent should use the calculator for math.',
  tools: [weatherTool, calculatorTool],
  prompt: 'What is 1234 times 567?',
  expectedToolCalls: [
    {
      tool: 'calculator',
      partialMatch: true,
    },
  ],
});

// Export the suite as default
export default defineSuite({
  name: 'My Custom Scenarios',
  description: 'Scenarios for testing my AI agent.',
  scenarios: [weatherScenario, mathScenario],
});
`;

// ---------------------------------------------------------------------------
// CLI Setup
// ---------------------------------------------------------------------------

const program = new Command();

program
  .name('agentlens')
  .description('AI Agent Tool-Call Reliability Testing Framework')
  .version('0.1.0');

// ---------------------------------------------------------------------------
// run command
// ---------------------------------------------------------------------------

program
  .command('run')
  .description('Run scenarios against a provider and generate a report')
  .requiredOption('-p, --provider <provider>', 'LLM provider to test (anthropic|openai)')
  .option('-m, --model <model>', 'Model name (defaults to provider default)')
  .option('-s, --scenarios <path>', 'Path to scenario file (uses built-in scenarios if not provided)')
  .addOption(new Option('-f, --format <format>', 'Output format (console|json|markdown)').choices(['console', 'json', 'markdown']).default('console'))
  .option('-t, --threshold <number>', 'Pass threshold 0-1', '0.7')
  .option('-o, --output <path>', 'Write report to file instead of stdout')
  .action(async (opts: {
    provider: string;
    model?: string;
    scenarios?: string;
    format: string;
    threshold: string;
    output?: string;
  }) => {
    const format = opts.format as ReportFormat;
    const threshold = parseFloat(opts.threshold);

    if (isNaN(threshold) || threshold < 0 || threshold > 1) {
      console.error('\nError: --threshold must be a number between 0 and 1\n');
      process.exit(1);
    }

    const { provider, model } = resolveProvider(opts.provider, opts.model ?? '');
    const suites = await loadScenarios(opts.scenarios);

    const lens = new AgentLens({
      provider,
      model,
      passThreshold: threshold,
    });

    let allOutput = '';
    let totalFailed = 0;

    for (const suite of suites) {
      console.error(`Running suite: ${suite.name} (${suite.scenarios.length} scenarios)...`);
      const result = await lens.runSuite(suite);
      totalFailed += result.summary.failed;
      const report = lens.report(result, format);
      allOutput += report + '\n';
    }

    writeOutput(allOutput.trimEnd(), opts.output);

    process.exit(totalFailed > 0 ? 1 : 0);
  });

// ---------------------------------------------------------------------------
// reliability command
// ---------------------------------------------------------------------------

program
  .command('reliability')
  .description('Run reliability test: execute a scenario N times and measure consistency')
  .requiredOption('-p, --provider <provider>', 'LLM provider to test (anthropic|openai)')
  .option('-m, --model <model>', 'Model name (defaults to provider default)')
  .option('-s, --scenarios <path>', 'Path to scenario file (uses built-in scenarios if not provided)')
  .addOption(new Option('-f, --format <format>', 'Output format (console|json|markdown)').choices(['console', 'json', 'markdown']).default('console'))
  .option('-t, --threshold <number>', 'Pass threshold 0-1', '0.7')
  .option('-o, --output <path>', 'Write report to file instead of stdout')
  .option('-i, --iterations <number>', 'Number of iterations per scenario', '5')
  .option('--parallel', 'Run iterations in parallel', false)
  .option('--concurrency <number>', 'Max concurrent parallel runs', '3')
  .option('--delay <number>', 'Delay between iterations in ms', '0')
  .action(async (opts: {
    provider: string;
    model?: string;
    scenarios?: string;
    format: string;
    threshold: string;
    output?: string;
    iterations: string;
    parallel: boolean;
    concurrency: string;
    delay: string;
  }) => {
    const format = opts.format as ReportFormat;
    const threshold = parseFloat(opts.threshold);
    const iterations = parseInt(opts.iterations, 10);
    const concurrency = parseInt(opts.concurrency, 10);
    const delay = parseInt(opts.delay, 10);

    if (isNaN(threshold) || threshold < 0 || threshold > 1) {
      console.error('\nError: --threshold must be a number between 0 and 1\n');
      process.exit(1);
    }
    if (isNaN(iterations) || iterations < 1) {
      console.error('\nError: --iterations must be a positive integer\n');
      process.exit(1);
    }

    const { provider, model } = resolveProvider(opts.provider, opts.model ?? '');
    const suites = await loadScenarios(opts.scenarios);

    const lens = new AgentLens({
      provider,
      model,
      passThreshold: threshold,
    });

    const reliabilityConfig = {
      iterations,
      parallel: opts.parallel,
      concurrency,
      delay,
    };

    const allReliabilityResults = [];

    for (const suite of suites) {
      for (const scenario of suite.scenarios) {
        console.error(`Running reliability test: "${scenario.name}" (${iterations} iterations)...`);
        const result = await lens.runReliability(scenario, reliabilityConfig);
        allReliabilityResults.push(result);
      }
    }

    const report = lens.reportReliability(allReliabilityResults, format);
    writeOutput(report, opts.output);
    process.exit(0);
  });

// ---------------------------------------------------------------------------
// init command
// ---------------------------------------------------------------------------

program
  .command('init')
  .description('Create a sample scenario file in the current directory')
  .option('--name <filename>', 'Output filename', 'agentlens.scenarios.ts')
  .action((opts: { name: string }) => {
    const outputPath = path.resolve(process.cwd(), opts.name);

    if (fs.existsSync(outputPath)) {
      console.error(`\nError: File already exists: ${outputPath}\nDelete it first or choose a different name with --name.\n`);
      process.exit(1);
    }

    fs.writeFileSync(outputPath, SAMPLE_SCENARIO_FILE, 'utf-8');
    console.log(`\nCreated scenario file: ${outputPath}`);
    console.log('\nNext steps:');
    console.log('  1. Edit the file to define your tools and scenarios');
    console.log('  2. Set your API key: export ANTHROPIC_API_KEY=your-key');
    console.log(`  3. Run: agentlens run --provider anthropic --scenarios ${opts.name}\n`);
  });

// Show help when no command is given
if (process.argv.length <= 2) {
  program.help();
}

program.parse(process.argv);
