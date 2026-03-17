import type {
  AgentLensConfig,
  Scenario,
  ScenarioSuite,
  EvaluationResult,
  SuiteResult,
  SuiteSummary,
  ReliabilityResult,
  ReliabilityConfig,
  ReportFormat,
} from '../types';
import { DEFAULT_PASS_THRESHOLD } from '../types';
import { runScenario } from '../runners/single';
import { runReliabilityTest } from '../runners/reliability';
import { createReporter } from '../reporters/index';

/**
 * AgentLens — main orchestrator for tool-call reliability evaluation.
 *
 * Usage:
 *   const lens = new AgentLens({ provider, model: 'claude-sonnet-4-20250514' });
 *   const result = await lens.runSuite(myScenarioSuite);
 *   console.log(lens.report(result));
 */
export class AgentLens {
  private readonly config: AgentLensConfig;
  private readonly passThreshold: number;

  constructor(config: AgentLensConfig) {
    this.config = config;
    this.passThreshold = config.passThreshold ?? DEFAULT_PASS_THRESHOLD;
  }

  // ---------------------------------------------------------------------------
  // Single scenario
  // ---------------------------------------------------------------------------

  /**
   * Runs a single scenario and returns an EvaluationResult.
   */
  async run(scenario: Scenario): Promise<EvaluationResult> {
    const model = this.config.model ?? 'claude-sonnet-4-20250514';
    return runScenario(this.config.provider, scenario, model, this.config.weights);
  }

  // ---------------------------------------------------------------------------
  // Suite
  // ---------------------------------------------------------------------------

  /**
   * Runs all scenarios in a suite sequentially and returns a SuiteResult.
   */
  async runSuite(suite: ScenarioSuite): Promise<SuiteResult> {
    const start = Date.now();
    const results: EvaluationResult[] = [];

    for (const scenario of suite.scenarios) {
      // Merge suite-level defaults into each scenario
      const merged: Scenario = {
        ...scenario,
        tools:
          scenario.tools.length > 0
            ? scenario.tools
            : (suite.defaultTools ?? []),
        systemPrompt: scenario.systemPrompt ?? suite.defaultSystemPrompt,
      };

      const result = await this.run(merged);
      results.push(result);
    }

    const summary = this.buildSummary(results);

    return {
      suite: suite.name,
      results,
      summary,
      durationMs: Date.now() - start,
    };
  }

  // ---------------------------------------------------------------------------
  // Reliability
  // ---------------------------------------------------------------------------

  /**
   * Runs a scenario N times and aggregates reliability statistics.
   */
  async runReliability(
    scenario: Scenario,
    config: ReliabilityConfig,
  ): Promise<ReliabilityResult> {
    const model = this.config.model ?? 'claude-sonnet-4-20250514';
    return runReliabilityTest(
      this.config.provider,
      scenario,
      model,
      config,
      this.config.weights,
    );
  }

  // ---------------------------------------------------------------------------
  // Reporting
  // ---------------------------------------------------------------------------

  /**
   * Generates a formatted report for a SuiteResult.
   */
  report(results: SuiteResult, format: ReportFormat = 'console'): string {
    const reporter = createReporter(format, this.passThreshold);
    return reporter.report(results);
  }

  /**
   * Generates a formatted reliability report.
   */
  reportReliability(
    results: ReliabilityResult[],
    format: ReportFormat = 'console',
  ): string {
    const reporter = createReporter(format, this.passThreshold);
    if (reporter.reportReliability) {
      return reporter.reportReliability(results);
    }
    // Fallback: JSON stringify if reporter doesn't support reliability reporting
    return JSON.stringify(results, null, 2);
  }

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  private buildSummary(results: EvaluationResult[]): SuiteSummary {
    const total = results.length;

    if (total === 0) {
      return {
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
      };
    }

    let passed = 0;
    let sumScore = 0;
    let sumInvF1 = 0;
    let sumSelAcc = 0;
    let sumParAcc = 0;
    let sumSeqScore = 0;

    for (const r of results) {
      if (!r.error && r.metrics.overallScore >= this.passThreshold) {
        passed++;
      }
      sumScore += r.metrics.overallScore;
      sumInvF1 += r.metrics.invocation.f1;
      sumSelAcc += r.metrics.selection.accuracy;
      sumParAcc += r.metrics.parameters.accuracy;
      sumSeqScore += r.metrics.sequence.score;
    }

    return {
      totalScenarios: total,
      passed,
      failed: total - passed,
      averageScore: sumScore / total,
      averageMetrics: {
        invocationF1: sumInvF1 / total,
        selectionAccuracy: sumSelAcc / total,
        parameterAccuracy: sumParAcc / total,
        sequenceScore: sumSeqScore / total,
      },
    };
  }
}
