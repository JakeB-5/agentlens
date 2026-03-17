import { describe, it, expect } from 'vitest';
import { createConsoleReporter } from '../../src/reporters/console';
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
    scenario: 'test-scenario',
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
        totalExpected: 1,
        correct: 1,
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
      overallScore: 1,
    },
    actual: [{ tool: 'search', parameters: { query: 'hello' } }],
    expected: [{ tool: 'search' }],
    durationMs: 100,
    provider: 'mock',
    model: 'test-model',
    ...overrides,
  };
}

function makeSuiteResult(overrides: Partial<SuiteResult> = {}): SuiteResult {
  const result = makeEvalResult();
  return {
    suite: 'Test Suite',
    results: [result],
    summary: {
      totalScenarios: 1,
      passed: 1,
      failed: 0,
      averageScore: 1,
      averageMetrics: {
        invocationF1: 1,
        selectionAccuracy: 1,
        parameterAccuracy: 1,
        sequenceScore: 1,
      },
    },
    durationMs: 200,
    ...overrides,
  };
}

function makeReliabilityResult(overrides: Partial<ReliabilityResult> = {}): ReliabilityResult {
  return {
    scenario: 'reliability-scenario',
    iterations: 3,
    metrics: {
      meanScore: 0.9,
      standardDeviation: 0.05,
      minScore: 0.85,
      maxScore: 0.95,
      consistency: 0.8,
      coefficientOfVariation: 0.055,
    },
    iterationResults: [makeEvalResult(), makeEvalResult(), makeEvalResult()],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createConsoleReporter', () => {
  it('report() produces non-empty string for a valid SuiteResult', () => {
    const reporter = createConsoleReporter();
    const output = reporter.report(makeSuiteResult());
    expect(typeof output).toBe('string');
    expect(output.length).toBeGreaterThan(0);
  });

  it('contains scenario names in output', () => {
    const reporter = createConsoleReporter();
    const suite = makeSuiteResult({
      results: [makeEvalResult({ scenario: 'my-unique-scenario' })],
    });
    const output = reporter.report(suite);
    expect(output).toContain('my-unique-scenario');
  });

  it('contains suite name in output', () => {
    const reporter = createConsoleReporter();
    const suite = makeSuiteResult({ suite: 'MySuite' });
    const output = reporter.report(suite);
    expect(output).toContain('MySuite');
  });

  it('shows PASS indicator for score above threshold', () => {
    const reporter = createConsoleReporter(0.7);
    const suite = makeSuiteResult({
      results: [makeEvalResult({ metrics: { ...makeEvalResult().metrics, overallScore: 0.9 } })],
    });
    const output = reporter.report(suite);
    expect(output).toContain('PASS');
  });

  it('shows FAIL indicator for score below threshold', () => {
    const reporter = createConsoleReporter(0.7);
    const failResult = makeEvalResult();
    failResult.metrics = { ...failResult.metrics, overallScore: 0.5 };
    const suite = makeSuiteResult({
      results: [failResult],
      summary: {
        totalScenarios: 1,
        passed: 0,
        failed: 1,
        averageScore: 0.5,
        averageMetrics: {
          invocationF1: 0.5,
          selectionAccuracy: 0.5,
          parameterAccuracy: 0.5,
          sequenceScore: 0.5,
        },
      },
    });
    const output = reporter.report(suite);
    expect(output).toContain('FAIL');
  });

  it('handles suite with 0 scenarios', () => {
    const reporter = createConsoleReporter();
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
    expect(typeof output).toBe('string');
    expect(output.length).toBeGreaterThan(0);
  });

  it('handles suite with all passing scenarios', () => {
    const reporter = createConsoleReporter(0.7);
    const suite = makeSuiteResult({
      results: [
        makeEvalResult({ scenario: 'pass-1' }),
        makeEvalResult({ scenario: 'pass-2' }),
      ],
      summary: {
        totalScenarios: 2,
        passed: 2,
        failed: 0,
        averageScore: 1,
        averageMetrics: {
          invocationF1: 1,
          selectionAccuracy: 1,
          parameterAccuracy: 1,
          sequenceScore: 1,
        },
      },
    });
    const output = reporter.report(suite);
    expect(output).toContain('pass-1');
    expect(output).toContain('pass-2');
  });

  it('handles suite with all failing scenarios', () => {
    const reporter = createConsoleReporter(0.7);
    const lowScore = makeEvalResult();
    lowScore.metrics = { ...lowScore.metrics, overallScore: 0.3 };
    const suite = makeSuiteResult({
      results: [{ ...lowScore, scenario: 'fail-1' }, { ...lowScore, scenario: 'fail-2' }],
      summary: {
        totalScenarios: 2,
        passed: 0,
        failed: 2,
        averageScore: 0.3,
        averageMetrics: {
          invocationF1: 0.3,
          selectionAccuracy: 0.3,
          parameterAccuracy: 0.3,
          sequenceScore: 0.3,
        },
      },
    });
    const output = reporter.report(suite);
    expect(output).toContain('FAIL');
    expect(output).toContain('fail-1');
    expect(output).toContain('fail-2');
  });

  it('reportReliability() produces output for ReliabilityResult[]', () => {
    const reporter = createConsoleReporter();
    const output = reporter.reportReliability!([makeReliabilityResult()]);
    expect(typeof output).toBe('string');
    expect(output.length).toBeGreaterThan(0);
    expect(output).toContain('reliability-scenario');
  });

  it('reportReliability() handles empty array', () => {
    const reporter = createConsoleReporter();
    const output = reporter.reportReliability!([]);
    expect(typeof output).toBe('string');
    expect(output.length).toBeGreaterThan(0);
  });
});
