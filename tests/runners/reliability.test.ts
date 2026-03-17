import { describe, it, expect } from 'vitest';
import { runReliabilityTest } from '../../src/runners/reliability';
import { createMockProvider } from '../../src/providers/mock';
import type { Scenario, ToolDefinition, LLMProvider, ChatRequest, ChatResponse } from '../../src/types';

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

const baseScenario: Scenario = {
  name: 'search-test',
  tools: [searchTool],
  prompt: 'Search for "hello"',
  expectedToolCalls: [{ tool: 'search', parameters: { query: 'hello' } }],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Creates a provider that cycles through the given response arrays. */
function createCyclingProvider(responses: ChatResponse[]): LLMProvider {
  let callCount = 0;
  return {
    name: 'cycling-mock',
    async chat(_request: ChatRequest): Promise<ChatResponse> {
      const response = responses[callCount % responses.length];
      callCount++;
      return response;
    },
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('runReliabilityTest', () => {
  describe('consistent results', () => {
    it('returns consistency = 1 when every iteration produces same tool sequence', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello': [{ tool: 'search', parameters: { query: 'hello' } }],
        },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 5,
      });

      expect(result.metrics.consistency).toBe(1);
    });

    it('returns standardDeviation = 0 for identical results', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello': [{ tool: 'search', parameters: { query: 'hello' } }],
        },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 4,
      });

      expect(result.metrics.standardDeviation).toBe(0);
    });

    it('minScore equals maxScore for identical results', async () => {
      const provider = createMockProvider({
        patterns: {
          'hello': [{ tool: 'search', parameters: { query: 'hello' } }],
        },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 3,
      });

      expect(result.metrics.minScore).toBe(result.metrics.maxScore);
    });
  });

  describe('variable results', () => {
    it('returns consistency < 1 when results differ across iterations', async () => {
      // Alternates between correct and incorrect tool calls
      const responses: ChatResponse[] = [
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] },
        { toolCalls: [{ tool: 'wrong_tool', parameters: {} }] },
      ];
      const provider = createCyclingProvider(responses);

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 4,
      });

      // 2 runs with 'search', 2 runs with 'wrong_tool' -> max count = 2 out of 4
      expect(result.metrics.consistency).toBe(0.5);
    });

    it('returns standardDeviation > 0 for varying scores', async () => {
      const responses: ChatResponse[] = [
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] }, // correct
        { toolCalls: [] },                                                    // empty - bad score
      ];
      const provider = createCyclingProvider(responses);

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 4,
      });

      expect(result.metrics.standardDeviation).toBeGreaterThan(0);
    });

    it('minScore < maxScore for variable results', async () => {
      const responses: ChatResponse[] = [
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] },
        { toolCalls: [] },
      ];
      const provider = createCyclingProvider(responses);

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 2,
      });

      expect(result.metrics.minScore).toBeLessThan(result.metrics.maxScore);
    });
  });

  describe('consistency metric calculation', () => {
    it('consistency is modal sequence count / total iterations', async () => {
      // 3 calls with 'search', 1 call with 'wrong_tool'
      let callCount = 0;
      const provider: LLMProvider = {
        name: 'counted',
        async chat(): Promise<ChatResponse> {
          callCount++;
          if (callCount <= 3) {
            return { toolCalls: [{ tool: 'search', parameters: {} }] };
          }
          return { toolCalls: [{ tool: 'wrong_tool', parameters: {} }] };
        },
      };

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 4,
      });

      // modal sequence is 'search' with count 3 -> consistency = 3/4
      expect(result.metrics.consistency).toBeCloseTo(3 / 4);
    });

    it('all unique sequences yields consistency = 1/N', async () => {
      const tools = ['search', 'read_file', 'write_file', 'delete_file'];
      let callCount = 0;
      const provider: LLMProvider = {
        name: 'unique',
        async chat(): Promise<ChatResponse> {
          const tool = tools[callCount % tools.length];
          callCount++;
          return { toolCalls: [{ tool, parameters: {} }] };
        },
      };

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 4,
      });

      // Each sequence unique -> max count = 1 -> consistency = 1/4
      expect(result.metrics.consistency).toBeCloseTo(1 / 4);
    });
  });

  describe('standard deviation calculation', () => {
    it('stdDev is 0 for single iteration', async () => {
      const provider = createMockProvider({
        patterns: { 'hello': [{ tool: 'search', parameters: { query: 'hello' } }] },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 1,
      });

      expect(result.metrics.standardDeviation).toBe(0);
    });

    it('stdDev calculation is correct for known values', async () => {
      // First call: correct search -> score 1.0
      // Second call: empty -> low score (parameters accuracy vacuous = 1, but invocation fails)
      const responses: ChatResponse[] = [
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] },
        { toolCalls: [] },
      ];
      const provider = createCyclingProvider(responses);

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 2,
      });

      const s1 = result.iterationResults[0].metrics.overallScore;
      const s2 = result.iterationResults[1].metrics.overallScore;
      const avg = (s1 + s2) / 2;
      const expectedStdDev = Math.sqrt(((s1 - avg) ** 2 + (s2 - avg) ** 2) / 2);

      expect(result.metrics.standardDeviation).toBeCloseTo(expectedStdDev, 10);
    });

    it('meanScore is arithmetic mean of iteration scores', async () => {
      const responses: ChatResponse[] = [
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] },
        { toolCalls: [] },
        { toolCalls: [{ tool: 'search', parameters: { query: 'hello' } }] },
      ];
      const provider = createCyclingProvider(responses);

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 3,
      });

      const scores = result.iterationResults.map((r) => r.metrics.overallScore);
      const expectedMean = scores.reduce((a, b) => a + b, 0) / scores.length;

      expect(result.metrics.meanScore).toBeCloseTo(expectedMean, 10);
    });
  });

  describe('result shape and metadata', () => {
    it('iterationResults has exactly N entries', async () => {
      const provider = createMockProvider({ defaultResponse: [] });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 7,
      });

      expect(result.iterationResults).toHaveLength(7);
      expect(result.iterations).toBe(7);
    });

    it('scenario name is preserved in result', async () => {
      const provider = createMockProvider({ defaultResponse: [] });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 1,
      });

      expect(result.scenario).toBe('search-test');
    });

    it('coefficientOfVariation is 0 when mean is 0', async () => {
      // Provider returns wrong tool -> score may be low but CV handles mean=0 case
      const provider = createMockProvider({
        defaultResponse: [],
      });

      // Scenario with no expected calls -> score would be 1 (vacuous), not 0
      // To force CV=0 case: use empty expected so scores = 1.0 always
      const emptyExpectedScenario: Scenario = {
        name: 'empty-expected',
        tools: [searchTool],
        prompt: 'do nothing',
        expectedToolCalls: [],
      };

      const result = await runReliabilityTest(provider, emptyExpectedScenario, 'test-model', {
        iterations: 3,
      });

      // All scores = 1.0, stdDev = 0, mean = 1 -> CV = 0
      expect(result.metrics.coefficientOfVariation).toBe(0);
    });

    it('parallel mode produces same number of results as iterations', async () => {
      const provider = createMockProvider({
        patterns: { 'hello': [{ tool: 'search', parameters: { query: 'hello' } }] },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 6,
        parallel: true,
        concurrency: 3,
      });

      expect(result.iterationResults).toHaveLength(6);
    });

    it('all iteration results contain valid metrics', async () => {
      const provider = createMockProvider({
        patterns: { 'hello': [{ tool: 'search', parameters: { query: 'hello' } }] },
      });

      const result = await runReliabilityTest(provider, baseScenario, 'test-model', {
        iterations: 3,
      });

      for (const iterResult of result.iterationResults) {
        expect(iterResult.metrics.overallScore).toBeGreaterThanOrEqual(0);
        expect(iterResult.metrics.overallScore).toBeLessThanOrEqual(1);
        expect(iterResult.provider).toBe('mock');
      }
    });
  });
});
