import { describe, it, expect } from 'vitest';
import { createJsonReporter } from '../../src/reporters/json';
import type {
  SuiteResult,
  EvaluationResult,
  ReliabilityResult,
} from '../../src/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEvalResult(overrides: Partial<EvaluationResult> = {}): EvaluationResult {
  return {
    scenario: 'json-scenario',
    metrics: {
      invocation: {
        truePositives: 1,
        falsePositives: 0,
        falseNegatives: 0,
        precision: 1,
        recall: 1,
        f1: 1,
      },
      selection: { correct: 1, total: 1, accuracy: 1, mismatches: [] },
      parameters: {
        totalExpected: 2,
        correct: 2,
        missing: 0,
        extra: 0,
        wrongValue: 0,
        accuracy: 1,
        details: [],
      },
      sequence: {
        lcsLength: 1,
        expectedLength: 1,
        actualLength: 1,
        score: 1,
        expectedSequence: ['search'],
        actualSequence: ['search'],
      },
      overallScore: 0.987654321,
    },
    actual: [{ tool: 'search', parameters: { query: 'test', limit: 10 } }],
    expected: [{ tool: 'search', parameters: { query: 'test' } }],
    durationMs: 150,
    provider: 'mock',
    model: 'test-model',
    ...overrides,
  };
}

function makeSuiteResult(overrides: Partial<SuiteResult> = {}): SuiteResult {
  return {
    suite: 'JSON Test Suite',
    results: [makeEvalResult()],
    summary: {
      totalScenarios: 1,
      passed: 1,
      failed: 0,
      averageScore: 0.987654321,
      averageMetrics: {
        invocationF1: 1,
        selectionAccuracy: 1,
        parameterAccuracy: 1,
        sequenceScore: 1,
      },
    },
    durationMs: 300,
    ...overrides,
  };
}

function makeReliabilityResult(): ReliabilityResult {
  return {
    scenario: 'reliability-scenario',
    iterations: 2,
    metrics: {
      meanScore: 0.9,
      standardDeviation: 0.05,
      minScore: 0.85,
      maxScore: 0.95,
      consistency: 0.8,
      coefficientOfVariation: 0.055,
    },
    iterationResults: [makeEvalResult(), makeEvalResult()],
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createJsonReporter', () => {
  it('report() returns a valid JSON string', () => {
    const reporter = createJsonReporter();
    const output = reporter.report(makeSuiteResult());
    expect(() => JSON.parse(output)).not.toThrow();
  });

  it('parsed JSON has correct suite name', () => {
    const reporter = createJsonReporter();
    const output = reporter.report(makeSuiteResult({ suite: 'My Suite' }));
    const parsed = JSON.parse(output);
    expect(parsed.suite).toBe('My Suite');
  });

  it('parsed JSON has results array', () => {
    const reporter = createJsonReporter();
    const output = reporter.report(makeSuiteResult());
    const parsed = JSON.parse(output);
    expect(Array.isArray(parsed.results)).toBe(true);
    expect(parsed.results.length).toBe(1);
  });

  it('parsed JSON has summary with correct fields', () => {
    const reporter = createJsonReporter();
    const output = reporter.report(makeSuiteResult());
    const parsed = JSON.parse(output);
    expect(parsed.summary).toBeDefined();
    expect(typeof parsed.summary.totalScenarios).toBe('number');
    expect(typeof parsed.summary.passed).toBe('number');
    expect(typeof parsed.summary.failed).toBe('number');
    expect(typeof parsed.summary.averageScore).toBe('number');
  });

  it('handles empty results array', () => {
    const reporter = createJsonReporter();
    const suite = makeSuiteResult({
      results: [],
      summary: {
        totalScenarios: 0,
        passed: 0,
        failed: 0,
        averageScore: 0,
        averageMetrics: {
          invocationF1: 0,
          selectionAccuracy: 0,
          parameterAccuracy: 0,
          sequenceScore: 0,
        },
      },
    });
    const output = reporter.report(suite);
    const parsed = JSON.parse(output);
    expect(parsed.results).toEqual([]);
    expect(parsed.summary.totalScenarios).toBe(0);
  });

  it('preserves numeric precision in metrics', () => {
    const reporter = createJsonReporter();
    const score = 0.987654321;
    const suite = makeSuiteResult({
      summary: {
        totalScenarios: 1,
        passed: 1,
        failed: 0,
        averageScore: score,
        averageMetrics: {
          invocationF1: score,
          selectionAccuracy: score,
          parameterAccuracy: score,
          sequenceScore: score,
        },
      },
    });
    const output = reporter.report(suite);
    const parsed = JSON.parse(output);
    expect(parsed.summary.averageScore).toBe(score);
  });

  it('format property is json', () => {
    const reporter = createJsonReporter();
    expect(reporter.format).toBe('json');
  });

  it('reportReliability() returns valid JSON array', () => {
    const reporter = createJsonReporter();
    const output = reporter.reportReliability!([makeReliabilityResult()]);
    expect(() => JSON.parse(output)).not.toThrow();
    const parsed = JSON.parse(output);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0].scenario).toBe('reliability-scenario');
  });

  it('scenario result contains provider and model fields', () => {
    const reporter = createJsonReporter();
    const output = reporter.report(makeSuiteResult());
    const parsed = JSON.parse(output);
    const firstResult = parsed.results[0];
    expect(firstResult.provider).toBe('mock');
    expect(firstResult.model).toBe('test-model');
  });
});
