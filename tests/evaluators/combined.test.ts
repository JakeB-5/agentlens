import { describe, it, expect } from 'vitest';
import { evaluateToolCalls } from '../../src/evaluators/index';
import type { ToolCall, ExpectedToolCall, MetricWeights } from '../../src/types';
import { DEFAULT_WEIGHTS } from '../../src/types';

describe('evaluateToolCalls (combined)', () => {
  it('perfect score scenario - all metrics 1.0', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];

    const result = evaluateToolCalls(actual, expected);

    expect(result.invocation.f1).toBe(1);
    expect(result.selection.accuracy).toBe(1);
    expect(result.parameters.accuracy).toBe(1);
    expect(result.sequence.score).toBe(1);
    expect(result.overallScore).toBe(1);
  });

  it('zero score scenario - nothing matches', () => {
    const actual: ToolCall[] = [
      { tool: 'delete_file', parameters: { path: '/wrong' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];

    const result = evaluateToolCalls(actual, expected);

    // invocation: TP=0, FP=1, FN=2 -> precision=0, recall=0, f1=0
    expect(result.invocation.f1).toBe(0);
    // selection: at index 0 delete_file != search; at index 1 no actual -> null
    expect(result.selection.accuracy).toBe(0);
    // parameters: tool mismatch at index 0, nothing to evaluate
    expect(result.parameters.accuracy).toBe(1); // vacuous
    // sequence: LCS=0
    expect(result.sequence.score).toBe(0);

    // overallScore with default weights:
    // (0.25*0 + 0.30*0 + 0.30*1 + 0.15*0) / 1.0 = 0.30
    expect(result.overallScore).toBeCloseTo(0.30);
  });

  it('custom weights - invocation-only weighting', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
    ];

    const weights: MetricWeights = {
      invocation: 1,
      selection: 0,
      parameters: 0,
      sequence: 0,
    };

    const result = evaluateToolCalls(actual, expected, weights);

    // With only invocation weighted (all 1s), overall = invocation.f1 = 1
    expect(result.overallScore).toBe(1);
    expect(result.invocation.f1).toBe(1);
  });

  it('custom weights - equal weights normalisation', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];

    const weights: MetricWeights = {
      invocation: 1,
      selection: 1,
      parameters: 1,
      sequence: 1,
    };

    const result = evaluateToolCalls(actual, expected, weights);

    // All metrics are 1, so normalised score = (1+1+1+1)/4 = 1
    expect(result.overallScore).toBe(1);
  });

  it('default weights are applied when no weights passed', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
    ];

    const resultDefault = evaluateToolCalls(actual, expected);
    const resultExplicit = evaluateToolCalls(actual, expected, DEFAULT_WEIGHTS);

    expect(resultDefault.overallScore).toBeCloseTo(resultExplicit.overallScore);
  });

  it('partial match scenario - some correct tools, some wrong parameters', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'wrong' } }, // correct tool, wrong param
      { tool: 'wrong_tool', parameters: {} },              // wrong tool
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/file.txt' } },
    ];

    const result = evaluateToolCalls(actual, expected);

    // invocation: search matches (TP=1), wrong_tool is FP, read_file is FN
    expect(result.invocation.truePositives).toBe(1);
    expect(result.invocation.falsePositives).toBe(1);
    expect(result.invocation.falseNegatives).toBe(1);

    // selection: index 0 search=search (correct), index 1 wrong_tool!=read_file
    expect(result.selection.correct).toBe(1);
    expect(result.selection.accuracy).toBe(0.5);

    // parameters: index 0 tools match -> query wrong_value; index 1 skipped
    expect(result.parameters.wrongValue).toBe(1);
    expect(result.parameters.accuracy).toBe(0);

    expect(result.overallScore).toBeGreaterThan(0);
    expect(result.overallScore).toBeLessThan(1);
  });

  it('empty arrays - all metrics vacuously perfect', () => {
    const result = evaluateToolCalls([], []);

    expect(result.invocation.f1).toBe(1);
    expect(result.selection.accuracy).toBe(1);
    expect(result.parameters.accuracy).toBe(1);
    expect(result.sequence.score).toBe(1);
    expect(result.overallScore).toBe(1);
  });

  it('returns correct sub-metric shapes', () => {
    const actual: ToolCall[] = [{ tool: 'search', parameters: { q: 'test' } }];
    const expected: ExpectedToolCall[] = [{ tool: 'search', parameters: { q: 'test' } }];

    const result = evaluateToolCalls(actual, expected);

    // invocation shape
    expect(result.invocation).toHaveProperty('truePositives');
    expect(result.invocation).toHaveProperty('falsePositives');
    expect(result.invocation).toHaveProperty('falseNegatives');
    expect(result.invocation).toHaveProperty('precision');
    expect(result.invocation).toHaveProperty('recall');
    expect(result.invocation).toHaveProperty('f1');

    // selection shape
    expect(result.selection).toHaveProperty('correct');
    expect(result.selection).toHaveProperty('total');
    expect(result.selection).toHaveProperty('accuracy');
    expect(result.selection).toHaveProperty('mismatches');

    // parameters shape
    expect(result.parameters).toHaveProperty('totalExpected');
    expect(result.parameters).toHaveProperty('correct');
    expect(result.parameters).toHaveProperty('missing');
    expect(result.parameters).toHaveProperty('extra');
    expect(result.parameters).toHaveProperty('wrongValue');
    expect(result.parameters).toHaveProperty('accuracy');
    expect(result.parameters).toHaveProperty('details');

    // sequence shape
    expect(result.sequence).toHaveProperty('lcsLength');
    expect(result.sequence).toHaveProperty('expectedLength');
    expect(result.sequence).toHaveProperty('actualLength');
    expect(result.sequence).toHaveProperty('score');
    expect(result.sequence).toHaveProperty('expectedSequence');
    expect(result.sequence).toHaveProperty('actualSequence');
  });
});
