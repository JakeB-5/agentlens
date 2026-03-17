import type { Reporter, SuiteResult, ReliabilityResult, EvaluationResult } from '../types';

function pct(val: number): string {
  return (val * 100).toFixed(1) + '%';
}

function badge(passed: boolean): string {
  return passed ? '✅ PASS' : '❌ FAIL';
}

function renderTable(results: EvaluationResult[], threshold: number): string {
  const lines: string[] = [];

  lines.push('| # | Scenario | Score | Invoc F1 | Select | Params | Seq | Status |');
  lines.push('|---|----------|-------|----------|--------|--------|-----|--------|');

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const passed = !r.error && r.metrics.overallScore >= threshold;
    const score = r.error ? 'ERROR' : pct(r.metrics.overallScore);
    const inv = r.error ? '-' : pct(r.metrics.invocation.f1);
    const sel = r.error ? '-' : pct(r.metrics.selection.accuracy);
    const par = r.error ? '-' : pct(r.metrics.parameters.accuracy);
    const seq = r.error ? '-' : pct(r.metrics.sequence.score);
    const status = r.error ? `⛔ ${r.error}` : badge(passed);
    lines.push(`| ${i + 1} | ${r.scenario} | ${score} | ${inv} | ${sel} | ${par} | ${seq} | ${status} |`);
  }

  return lines.join('\n');
}

function renderScenarioDetails(results: EvaluationResult[]): string {
  const lines: string[] = [];

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    lines.push(`### ${i + 1}. ${r.scenario}`);

    if (r.scenarioDescription) {
      lines.push('');
      lines.push(`> ${r.scenarioDescription}`);
    }

    if (r.error) {
      lines.push('');
      lines.push(`**Error:** ${r.error}`);
      lines.push('');
      continue;
    }

    lines.push('');
    lines.push(`**Provider:** \`${r.provider}\` | **Model:** \`${r.model}\` | **Duration:** ${r.durationMs}ms`);
    lines.push('');

    // Expected vs actual tool calls
    const expectedTools = r.expected.map((e) => `\`${e.tool}\``).join(', ') || '_(none)_';
    const actualTools = r.actual.map((a) => `\`${a.tool}\``).join(', ') || '_(none)_';
    lines.push(`**Expected tools:** ${expectedTools}`);
    lines.push(`**Actual tools:** ${actualTools}`);
    lines.push('');

    // Metric breakdown table
    lines.push('| Metric | Score |');
    lines.push('|--------|-------|');
    lines.push(`| Invocation F1 | ${pct(r.metrics.invocation.f1)} |`);
    lines.push(`| Selection Accuracy | ${pct(r.metrics.selection.accuracy)} |`);
    lines.push(`| Parameter Accuracy | ${pct(r.metrics.parameters.accuracy)} |`);
    lines.push(`| Sequence Score | ${pct(r.metrics.sequence.score)} |`);
    lines.push(`| **Overall Score** | **${pct(r.metrics.overallScore)}** |`);
    lines.push('');

    // Parameter details if any mismatches
    const badParams = r.metrics.parameters.details.filter((d) => d.status !== 'correct');
    if (badParams.length > 0) {
      lines.push('**Parameter issues:**');
      lines.push('');
      lines.push('| Tool | Parameter | Expected | Actual | Status |');
      lines.push('|------|-----------|----------|--------|--------|');
      for (const d of badParams) {
        const exp = d.expected === undefined ? '_(missing)_' : `\`${JSON.stringify(d.expected)}\``;
        const act = d.actual === undefined ? '_(missing)_' : `\`${JSON.stringify(d.actual)}\``;
        lines.push(`| ${d.toolName} | ${d.paramName} | ${exp} | ${act} | ${d.status} |`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function createMarkdownReporter(): Reporter {
  return {
    format: 'markdown',

    report(results: SuiteResult): string {
      const lines: string[] = [];
      const { suite, summary, durationMs } = results;
      const threshold = 0.7; // default display threshold

      lines.push(`# AgentLens Report: ${suite}`);
      lines.push('');

      // Summary section
      lines.push('## Summary');
      lines.push('');
      lines.push(`| Field | Value |`);
      lines.push(`|-------|-------|`);
      lines.push(`| Total Scenarios | ${summary.totalScenarios} |`);
      lines.push(`| Passed | ✅ ${summary.passed} |`);
      lines.push(`| Failed | ❌ ${summary.failed} |`);
      lines.push(`| Pass Rate | ${summary.totalScenarios === 0 ? 'N/A' : pct(summary.passed / summary.totalScenarios)} |`);
      lines.push(`| Average Score | ${pct(summary.averageScore)} |`);
      lines.push(`| Invocation F1 (avg) | ${pct(summary.averageMetrics.invocationF1)} |`);
      lines.push(`| Selection Accuracy (avg) | ${pct(summary.averageMetrics.selectionAccuracy)} |`);
      lines.push(`| Parameter Accuracy (avg) | ${pct(summary.averageMetrics.parameterAccuracy)} |`);
      lines.push(`| Sequence Score (avg) | ${pct(summary.averageMetrics.sequenceScore)} |`);
      lines.push(`| Total Duration | ${durationMs}ms |`);
      lines.push('');

      // Results table
      lines.push('## Results');
      lines.push('');
      lines.push(renderTable(results.results, threshold));
      lines.push('');

      // Per-scenario details
      lines.push('## Scenario Details');
      lines.push('');
      lines.push(renderScenarioDetails(results.results));

      return lines.join('\n');
    },

    reportReliability(results: ReliabilityResult[]): string {
      const lines: string[] = [];

      lines.push('# AgentLens Reliability Report');
      lines.push('');
      lines.push('## Summary');
      lines.push('');
      lines.push('| Scenario | Iterations | Mean | StdDev | Min | Max | Consistency | CV |');
      lines.push('|----------|-----------|------|--------|-----|-----|-------------|-----|');

      for (const r of results) {
        const m = r.metrics;
        lines.push(
          `| ${r.scenario} | ${r.iterations} | ${pct(m.meanScore)} | ${pct(m.standardDeviation)} | ${pct(m.minScore)} | ${pct(m.maxScore)} | ${pct(m.consistency)} | ${m.coefficientOfVariation.toFixed(3)} |`,
        );
      }

      lines.push('');

      // Per-scenario details
      lines.push('## Scenario Details');
      lines.push('');

      for (const r of results) {
        lines.push(`### ${r.scenario}`);
        lines.push('');
        lines.push(`**Iterations:** ${r.iterations}`);
        lines.push('');
        lines.push('| Iteration | Score | Tools Called |');
        lines.push('|-----------|-------|--------------|');

        for (let i = 0; i < r.iterationResults.length; i++) {
          const ir = r.iterationResults[i];
          const score = ir.error ? 'ERROR' : pct(ir.metrics.overallScore);
          const tools = ir.actual.map((a) => `\`${a.tool}\``).join(', ') || '_(none)_';
          lines.push(`| ${i + 1} | ${score} | ${tools} |`);
        }

        lines.push('');
      }

      return lines.join('\n');
    },
  };
}
