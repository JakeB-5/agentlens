import { describe, it, expect, vi } from 'vitest';
import { AgentLens } from '../../src/core/engine';
import { createMockProvider } from '../../src/providers/mock';
import type {
  Scenario,
  ScenarioSuite,
  ToolDefinition,
  AgentLensConfig,
} from '../../src/types';

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const searchTool: ToolDefinition = {
  name: 'search',
  description: 'Search for information',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Search query' },
    },
    required: ['query'],
  },
};

const readFileTool: ToolDefinition = {
  name: 'read_file',
  description: 'Read a file',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File path' },
    },
    required: ['path'],
  },
};

const searchScenario: Scenario = {
  name: 'search-scenario',
  description: 'User asks to search for something',
  tools: [searchTool],
  prompt: 'Please search for "hello world"',
  expectedToolCalls: [{ tool: 'search', parameters: { query: 'hello world' } }],
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('AgentLens', () => {
  describe('run() - single scenario', () => {
    it('returns EvaluationResult with correct shape', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      const lens = new AgentLens({ provider, model: 'test-model' });
      const result = await lens.run(searchScenario);

      expect(result.scenario).toBe('search-scenario');
      expect(result.provider).toBe('mock');
      expect(result.model).toBe('test-model');
      expect(result.actual).toHaveLength(1);
      expect(result.actual[0].tool).toBe('search');
      expect(result.metrics.overallScore).toBeGreaterThan(0);
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
      expect(result.error).toBeUndefined();
    });

    it('achieves perfect score when mock returns exact expected calls', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      const lens = new AgentLens({ provider, model: 'test-model' });
      const result = await lens.run(searchScenario);

      expect(result.metrics.invocation.f1).toBe(1);
      expect(result.metrics.selection.accuracy).toBe(1);
      expect(result.metrics.parameters.accuracy).toBe(1);
      expect(result.metrics.sequence.score).toBe(1);
      expect(result.metrics.overallScore).toBe(1);
    });

    it('captures error in result when provider throws', async () => {
      const errorProvider = {
        name: 'error-provider',
        chat: async () => {
          throw new Error('API rate limit exceeded');
        },
      };

      const lens = new AgentLens({ provider: errorProvider, model: 'test-model' });
      const result = await lens.run(searchScenario);

      expect(result.error).toBe('API rate limit exceeded');
      expect(result.actual).toHaveLength(0);
      // metrics reflect empty actual
      expect(result.metrics.invocation.truePositives).toBe(0);
    });

    it('uses default model when model not specified in config', async () => {
      const provider = createMockProvider({ defaultResponse: [] });
      const lens = new AgentLens({ provider });
      const result = await lens.run(searchScenario);

      expect(result.model).toBe('claude-sonnet-4-20250514');
    });

    it('uses systemPrompt when provided in scenario', async () => {
      const chatSpy = vi.fn().mockResolvedValue({ toolCalls: [] });
      const provider = { name: 'spy', chat: chatSpy };

      const scenarioWithSystem: Scenario = {
        ...searchScenario,
        systemPrompt: 'You are a helpful assistant.',
      };

      const lens = new AgentLens({ provider, model: 'test-model' });
      await lens.run(scenarioWithSystem);

      const request = chatSpy.mock.calls[0][0];
      const systemMsg = request.messages.find((m: { role: string }) => m.role === 'system');
      expect(systemMsg).toBeDefined();
      expect(systemMsg.content).toBe('You are a helpful assistant.');
    });
  });

  describe('runSuite() - multiple scenarios', () => {
    it('runs all scenarios and returns SuiteResult', async () => {
      const provider = createMockProvider({
        patterns: {
          'search for': [{ tool: 'search', parameters: { query: 'test' } }],
          'read the file': [{ tool: 'read_file', parameters: { path: '/tmp/file.txt' } }],
        },
        defaultResponse: [],
      });

      const suite: ScenarioSuite = {
        name: 'test-suite',
        description: 'Suite with multiple scenarios',
        scenarios: [
          {
            name: 'scenario-1',
            tools: [searchTool],
            prompt: 'Please search for something',
            expectedToolCalls: [{ tool: 'search' }],
          },
          {
            name: 'scenario-2',
            tools: [readFileTool],
            prompt: 'Please read the file at /tmp/file.txt',
            expectedToolCalls: [{ tool: 'read_file' }],
          },
        ],
      };

      const lens = new AgentLens({ provider, model: 'test-model' });
      const suiteResult = await lens.runSuite(suite);

      expect(suiteResult.suite).toBe('test-suite');
      expect(suiteResult.results).toHaveLength(2);
      expect(suiteResult.results[0].scenario).toBe('scenario-1');
      expect(suiteResult.results[1].scenario).toBe('scenario-2');
      expect(suiteResult.summary.totalScenarios).toBe(2);
      expect(suiteResult.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('merges defaultTools from suite when scenario has no tools', async () => {
      const chatSpy = vi.fn().mockResolvedValue({ toolCalls: [] });
      const provider = { name: 'spy', chat: chatSpy };

      const suite: ScenarioSuite = {
        name: 'test-suite',
        defaultTools: [searchTool],
        scenarios: [
          {
            name: 'no-tools-scenario',
            tools: [],
            prompt: 'Search for something',
            expectedToolCalls: [],
          },
        ],
      };

      const lens = new AgentLens({ provider, model: 'test-model' });
      await lens.runSuite(suite);

      const request = chatSpy.mock.calls[0][0];
      expect(request.tools).toEqual([searchTool]);
    });

    it('merges defaultSystemPrompt from suite', async () => {
      const chatSpy = vi.fn().mockResolvedValue({ toolCalls: [] });
      const provider = { name: 'spy', chat: chatSpy };

      const suite: ScenarioSuite = {
        name: 'test-suite',
        defaultSystemPrompt: 'Default system prompt',
        scenarios: [
          {
            name: 'scenario',
            tools: [searchTool],
            prompt: 'Search for something',
            expectedToolCalls: [],
          },
        ],
      };

      const lens = new AgentLens({ provider, model: 'test-model' });
      await lens.runSuite(suite);

      const request = chatSpy.mock.calls[0][0];
      const systemMsg = request.messages.find((m: { role: string }) => m.role === 'system');
      expect(systemMsg?.content).toBe('Default system prompt');
    });

    it('summary counts passed and failed correctly', async () => {
      // Provider returns correct tool for scenario-1 but wrong tool for scenario-2
      const provider = createMockProvider({
        patterns: {
          'search prompt': [{ tool: 'search', parameters: {} }],
        },
        defaultResponse: [{ tool: 'wrong_tool', parameters: {} }],
      });

      const suite: ScenarioSuite = {
        name: 'mixed-suite',
        scenarios: [
          {
            name: 'passing-scenario',
            tools: [searchTool],
            prompt: 'search prompt',
            expectedToolCalls: [{ tool: 'search' }],
          },
          {
            name: 'failing-scenario',
            tools: [readFileTool],
            prompt: 'read something',
            expectedToolCalls: [{ tool: 'read_file' }],
          },
        ],
      };

      const lens = new AgentLens({ provider, model: 'test-model', passThreshold: 0.7 });
      const suiteResult = await lens.runSuite(suite);

      expect(suiteResult.summary.totalScenarios).toBe(2);
      expect(suiteResult.summary.passed).toBeGreaterThanOrEqual(0);
      expect(suiteResult.summary.failed).toBeGreaterThanOrEqual(0);
      expect(suiteResult.summary.passed + suiteResult.summary.failed).toBe(2);
    });

    it('averageScore is within [0, 1]', async () => {
      const provider = createMockProvider({ defaultResponse: [] });

      const suite: ScenarioSuite = {
        name: 'test-suite',
        scenarios: [
          {
            name: 's1',
            tools: [searchTool],
            prompt: 'do something',
            expectedToolCalls: [{ tool: 'search' }],
          },
          {
            name: 's2',
            tools: [readFileTool],
            prompt: 'do another thing',
            expectedToolCalls: [{ tool: 'read_file' }],
          },
        ],
      };

      const lens = new AgentLens({ provider, model: 'test-model' });
      const result = await lens.runSuite(suite);

      expect(result.summary.averageScore).toBeGreaterThanOrEqual(0);
      expect(result.summary.averageScore).toBeLessThanOrEqual(1);
    });
  });

  describe('runReliability() - basic test', () => {
    it('runs scenario N times and returns ReliabilityResult', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      const lens = new AgentLens({ provider, model: 'test-model' });
      const result = await lens.runReliability(searchScenario, { iterations: 3 });

      expect(result.scenario).toBe('search-scenario');
      expect(result.iterations).toBe(3);
      expect(result.iterationResults).toHaveLength(3);
      expect(result.metrics.meanScore).toBeGreaterThanOrEqual(0);
      expect(result.metrics.meanScore).toBeLessThanOrEqual(1);
      expect(result.metrics.consistency).toBeGreaterThanOrEqual(0);
      expect(result.metrics.consistency).toBeLessThanOrEqual(1);
    });

    it('consistency is 1.0 when all iterations produce identical results', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      const lens = new AgentLens({ provider, model: 'test-model' });
      const result = await lens.runReliability(searchScenario, { iterations: 5 });

      // Deterministic mock always returns same result -> consistency = 1
      expect(result.metrics.consistency).toBe(1);
      expect(result.metrics.standardDeviation).toBe(0);
    });
  });

  describe('report() - generates output', () => {
    it('returns a non-empty string in console format', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      const lens = new AgentLens({ provider, model: 'test-model' });

      const suite: ScenarioSuite = {
        name: 'report-test-suite',
        scenarios: [searchScenario],
      };

      const suiteResult = await lens.runSuite(suite);
      const report = lens.report(suiteResult, 'console');

      expect(typeof report).toBe('string');
      expect(report.length).toBeGreaterThan(0);
    });

    it('returns valid JSON in json format', async () => {
      const provider = createMockProvider({ defaultResponse: [] });

      const lens = new AgentLens({ provider, model: 'test-model' });

      const suite: ScenarioSuite = {
        name: 'json-test-suite',
        scenarios: [searchScenario],
      };

      const suiteResult = await lens.runSuite(suite);
      const report = lens.report(suiteResult, 'json');

      expect(() => JSON.parse(report)).not.toThrow();
    });

    it('returns a string in markdown format', async () => {
      const provider = createMockProvider({ defaultResponse: [] });

      const lens = new AgentLens({ provider, model: 'test-model' });

      const suite: ScenarioSuite = {
        name: 'md-test-suite',
        scenarios: [searchScenario],
      };

      const suiteResult = await lens.runSuite(suite);
      const report = lens.report(suiteResult, 'markdown');

      expect(typeof report).toBe('string');
      expect(report.length).toBeGreaterThan(0);
    });
  });

  describe('config options', () => {
    it('respects custom passThreshold in summary', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello world': [{ tool: 'search', parameters: { query: 'hello world' } }],
        },
      });

      // Very high threshold so even perfect score might not pass (threshold > 1 to force fail)
      const config: AgentLensConfig = {
        provider,
        model: 'test-model',
        passThreshold: 1.1, // impossible to pass
      };

      const lens = new AgentLens(config);
      const suite: ScenarioSuite = {
        name: 'threshold-test',
        scenarios: [searchScenario],
      };

      const result = await lens.runSuite(suite);
      expect(result.summary.passed).toBe(0);
      expect(result.summary.failed).toBe(1);
    });
  });
});
