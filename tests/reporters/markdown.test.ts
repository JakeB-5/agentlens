import { describe, it, expect } from 'vitest';
import { createMarkdownReporter } from '../../src/reporters/markdown';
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
    scenario: 'md-scenario',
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
  return {
    suite: 'Markdown Suite',
    results: [makeEvalResult()],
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

function makeReliabilityResult(): ReliabilityResult {
  return {
    scenario: 'md-reliability',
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
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createMarkdownReporter', () => {
  it('report() returns a markdown string with table headers', () => {
    const reporter = createMarkdownReporter();
    const output = reporter.report(makeSuiteResult());
    expect(typeof output).toBe('string');
    // Markdown table header row
    expect(output).toContain('| # |');
    expect(output).toContain('| Scenario |');
    expect(output).toContain('| Score |');
    expect(output).toContain('| Status |');
  });

  it('contains scenario names in output', () => {
    const reporter = createMarkdownReporter();
    const suite = makeSuiteResult({
      results: [makeEvalResult({ scenario: 'unique-md-scenario' })],
    });
    const output = reporter.report(suite);
    expect(output).toContain('unique-md-scenario');
  });

  it('contains suite name as heading', () => {
    const reporter = createMarkdownReporter();
    const suite = makeSuiteResult({ suite: 'My Awesome Suite' });
    const output = reporter.report(suite);
    expect(output).toContain('My Awesome Suite');
    expect(output).toMatch(/^# /m);
  });

  it('contains pass emoji for passing scenarios', () => {
    const reporter = createMarkdownReporter();
    const suite = makeSuiteResult({
      results: [makeEvalResult({ metrics: { ...makeEvalResult().metrics, overallScore: 1.0 } })],
    });
    const output = reporter.report(suite);
    expect(output).toContain('✅');
  });

  it('contains fail emoji for failing scenarios', () => {
    const reporter = createMarkdownReporter();
    const failResult = makeEvalResult();
    failResult.metrics = { ...failResult.metrics, overallScore: 0.3 };
    const suite = makeSuiteResult({
      results: [failResult],
      summary: {
        totalScenarios: 1,
        passed: 0,
        failed: 1,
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
    expect(output).toContain('❌');
  });

  it('handles empty results gracefully', () => {
    const reporter = createMarkdownReporter();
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
    expect(output).toContain('N/A');
  });

  it('format property is markdown', () => {
    const reporter = createMarkdownReporter();
    expect(reporter.format).toBe('markdown');
  });

  it('reportReliability() returns markdown with reliability table headers', () => {
    const reporter = createMarkdownReporter();
    const output = reporter.reportReliability!([makeReliabilityResult()]);
    expect(typeof output).toBe('string');
    expect(output).toContain('# AgentLens Reliability Report');
    expect(output).toContain('md-reliability');
  });

  it('report() includes Summary section', () => {
    const reporter = createMarkdownReporter();
    const output = reporter.report(makeSuiteResult());
    expect(output).toContain('## Summary');
    expect(output).toContain('## Results');
  });

  it('multiple scenarios are all represented in output', () => {
    const reporter = createMarkdownReporter();
    const suite = makeSuiteResult({
      results: [
        makeEvalResult({ scenario: 'alpha-scenario' }),
        makeEvalResult({ scenario: 'beta-scenario' }),
        makeEvalResult({ scenario: 'gamma-scenario' }),
      ],
      summary: {
        totalScenarios: 3,
        passed: 3,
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
    expect(output).toContain('alpha-scenario');
    expect(output).toContain('beta-scenario');
    expect(output).toContain('gamma-scenario');
  });
});
