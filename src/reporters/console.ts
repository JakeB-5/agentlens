import type { Reporter, SuiteResult, ReliabilityResult, EvaluationResult } from '../types';

// ANSI color codes
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
} as const;

// Box-drawing characters
const BOX = {
  topLeft: '╔',
  topRight: '╗',
  bottomLeft: '╚',
  bottomRight: '╝',
  horizontal: '═',
  vertical: '║',
  midLeft: '╠',
  midRight: '╣',
  cross: '╬',
  thinH: '─',
  thinV: '│',
  thinTL: '┌',
  thinTR: '┐',
  thinBL: '└',
  thinBR: '┘',
  thinML: '├',
  thinMR: '┤',
} as const;

function color(text: string, ...codes: string[]): string {
  return `${codes.join('')}${text}${C.reset}`;
}

function bold(text: string): string {
  return color(text, C.bold);
}

function scoreColor(score: number, threshold: number): string {
  if (score >= threshold) return C.green;
  if (score >= threshold * 0.8) return C.yellow;
  return C.red;
}

function formatScore(score: number, threshold: number): string {
  const pct = (score * 100).toFixed(1);
  const col = scoreColor(score, threshold);
  return color(`${pct}%`, col, C.bold);
}

function formatBar(score: number, width = 20): string {
  const filled = Math.round(score * width);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  if (score >= 0.8) return color(bar, C.green);
  if (score >= 0.6) return color(bar, C.yellow);
  return color(bar, C.red);
}

function pad(text: string, width: number, align: 'left' | 'right' = 'left'): string {
  // Strip ANSI codes for length calculation
  const stripped = text.replace(/\x1b\[[0-9;]*m/g, '');
  const padLen = Math.max(0, width - stripped.length);
  if (align === 'right') return ' '.repeat(padLen) + text;
  return text + ' '.repeat(padLen);
}

function line(width = 72, char = BOX.horizontal): string {
  return char.repeat(width);
}

function boxTop(width = 72): string {
  return BOX.topLeft + line(width - 2) + BOX.topRight;
}

function boxMid(width = 72): string {
  return BOX.midLeft + line(width - 2) + BOX.midRight;
}

function boxBot(width = 72): string {
  return BOX.bottomLeft + line(width - 2) + BOX.bottomRight;
}

function boxRow(content: string, width = 72): string {
  const stripped = content.replace(/\x1b\[[0-9;]*m/g, '');
  const padLen = Math.max(0, width - 2 - stripped.length - 2);
  return `${BOX.vertical} ${content}${' '.repeat(padLen)} ${BOX.vertical}`;
}

function renderScenarioResult(result: EvaluationResult, threshold: number, index: number): string {
  const lines: string[] = [];
  const { metrics, scenario, actual, expected, durationMs, error } = result;
  const passed = !error && metrics.overallScore >= threshold;

  const statusBadge = passed
    ? color(' PASS ', C.bold, C.bgGreen)
    : color(' FAIL ', C.bold, C.bgRed);

  const thinLine = BOX.thinTL + BOX.thinH.repeat(70) + BOX.thinTR;
  const thinBot = BOX.thinBL + BOX.thinH.repeat(70) + BOX.thinBR;

  lines.push(color(thinLine, C.dim));

  // Header row
  const idStr = color(`#${index + 1}`, C.dim);
  const nameStr = bold(scenario);
  const scoreStr = error ? color('ERROR', C.red, C.bold) : formatScore(metrics.overallScore, threshold);
  const durStr = color(`${durationMs}ms`, C.dim);
  const headerContent = `${idStr} ${nameStr}`;
  const headerRight = `${scoreStr}  ${statusBadge}  ${durStr}`;
  const hcLen = headerContent.replace(/\x1b\[[0-9;]*m/g, '').length;
  const hrLen = headerRight.replace(/\x1b\[[0-9;]*m/g, '').length;
  const spacer = ' '.repeat(Math.max(1, 70 - hcLen - hrLen));
  lines.push(`${color(BOX.thinV, C.dim)} ${headerContent}${spacer}${headerRight} ${color(BOX.thinV, C.dim)}`);

  if (error) {
    lines.push(`${color(BOX.thinV, C.dim)} ${color('Error: ' + error, C.red)}${' '.repeat(Math.max(0, 69 - error.length - 7))} ${color(BOX.thinV, C.dim)}`);
    lines.push(color(thinBot, C.dim));
    return lines.join('\n');
  }

  // Metrics row
  const bar = formatBar(metrics.overallScore);
  const barLen = 20;
  const metricsLeft = `  ${color('Invoc F1:', C.dim)} ${formatScore(metrics.invocation.f1, threshold)}  ${color('Select:', C.dim)} ${formatScore(metrics.selection.accuracy, threshold)}  ${color('Params:', C.dim)} ${formatScore(metrics.parameters.accuracy, threshold)}  ${color('Seq:', C.dim)} ${formatScore(metrics.sequence.score, threshold)}`;
  const mlLen = metricsLeft.replace(/\x1b\[[0-9;]*m/g, '').length;
  const barPad = ' '.repeat(Math.max(1, 70 - mlLen - barLen));
  lines.push(`${color(BOX.thinV, C.dim)} ${metricsLeft}${barPad}${bar} ${color(BOX.thinV, C.dim)}`);

  // Tool calls summary
  const expectedTools = expected.map((e) => e.tool).join(', ') || color('(none)', C.dim);
  const actualTools = actual.map((a) => a.tool).join(', ') || color('(none)', C.dim);
  const expStr = `  ${color('Expected:', C.dim)} ${color(expectedTools, C.cyan)}`;
  const actStr = `  ${color('Actual:', C.dim)}   ${color(actualTools, actual.length === 0 && expected.length === 0 ? C.green : actual.length === expected.length ? C.green : C.yellow)}`;
  const expLen = expStr.replace(/\x1b\[[0-9;]*m/g, '').length;
  const actLen = actStr.replace(/\x1b\[[0-9;]*m/g, '').length;
  lines.push(`${color(BOX.thinV, C.dim)} ${expStr}${' '.repeat(Math.max(0, 70 - expLen))} ${color(BOX.thinV, C.dim)}`);
  lines.push(`${color(BOX.thinV, C.dim)} ${actStr}${' '.repeat(Math.max(0, 70 - actLen))} ${color(BOX.thinV, C.dim)}`);

  lines.push(color(thinBot, C.dim));
  return lines.join('\n');
}

function renderSuiteSummary(result: SuiteResult, threshold: number): string {
  const lines: string[] = [];
  const { suite, summary, durationMs } = result;

  lines.push('');
  lines.push(color(boxTop(), C.cyan));

  // Title
  const title = `  AgentLens Report  ${color('▸', C.dim)}  ${suite}`;
  lines.push(color(boxRow(title), C.cyan));
  lines.push(color(boxMid(), C.cyan));

  // Pass/Fail bar
  const totalW = 40;
  const passW = summary.totalScenarios === 0 ? 0 : Math.round((summary.passed / summary.totalScenarios) * totalW);
  const failW = totalW - passW;
  const passBar = color('█'.repeat(passW), C.green);
  const failBar = color('█'.repeat(failW), C.red);
  const passLine = `  ${bold('Scenarios')}  ${passBar}${failBar}  ${color(String(summary.passed), C.green, C.bold)} passed  ${color(String(summary.failed), C.red, C.bold)} failed  ${color('/', C.dim)}  ${summary.totalScenarios} total`;
  lines.push(color(BOX.vertical, C.cyan) + ' ' + passLine + ' '.repeat(Math.max(0, 70 - passLine.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.cyan));

  lines.push(color(boxMid(), C.cyan));

  // Average metrics
  const avg = summary.averageMetrics;
  const overallLabel = pad('Overall Score', 16);
  const overallVal = formatScore(summary.averageScore, threshold);
  const overallBar = formatBar(summary.averageScore);
  const overallRow = `  ${bold(overallLabel)} ${overallVal}  ${overallBar}`;
  lines.push(color(BOX.vertical, C.cyan) + ' ' + overallRow + ' '.repeat(Math.max(0, 70 - overallRow.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.cyan));

  const metricsRows = [
    { label: 'Invocation F1', val: avg.invocationF1 },
    { label: 'Selection Acc', val: avg.selectionAccuracy },
    { label: 'Parameter Acc', val: avg.parameterAccuracy },
    { label: 'Sequence Score', val: avg.sequenceScore },
  ];

  for (const m of metricsRows) {
    const lbl = pad(m.label, 16);
    const val = formatScore(m.val, threshold);
    const bar = formatBar(m.val);
    const row = `  ${color(lbl, C.dim)} ${val}  ${bar}`;
    lines.push(color(BOX.vertical, C.cyan) + ' ' + row + ' '.repeat(Math.max(0, 70 - row.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.cyan));
  }

  lines.push(color(boxMid(), C.cyan));

  // Duration
  const durRow = `  ${color('Total duration:', C.dim)} ${color(`${durationMs}ms`, C.white)}  ${color('Threshold:', C.dim)} ${color(`${(threshold * 100).toFixed(0)}%`, C.yellow)}`;
  lines.push(color(BOX.vertical, C.cyan) + ' ' + durRow + ' '.repeat(Math.max(0, 70 - durRow.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.cyan));

  lines.push(color(boxBot(), C.cyan));
  return lines.join('\n');
}

function renderReliabilityResults(results: ReliabilityResult[]): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(color(boxTop(), C.magenta));
  const title = `  AgentLens Reliability Report`;
  lines.push(color(boxRow(title), C.magenta));
  lines.push(color(boxMid(), C.magenta));

  for (const r of results) {
    const { scenario, iterations, metrics } = r;
    const cv = metrics.coefficientOfVariation;
    const consistencyColor = metrics.consistency >= 0.8 ? C.green : metrics.consistency >= 0.5 ? C.yellow : C.red;
    const cvColor = cv <= 0.1 ? C.green : cv <= 0.2 ? C.yellow : C.red;

    const nameRow = `  ${bold(scenario)}  ${color(`(${iterations} iterations)`, C.dim)}`;
    lines.push(color(BOX.vertical, C.magenta) + ' ' + nameRow + ' '.repeat(Math.max(0, 70 - nameRow.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.magenta));

    const statsRow = `    ${color('Mean:', C.dim)} ${color((metrics.meanScore * 100).toFixed(1) + '%', C.white, C.bold)}  ${color('StdDev:', C.dim)} ${color((metrics.standardDeviation * 100).toFixed(2) + '%', C.white)}  ${color('Min:', C.dim)} ${color((metrics.minScore * 100).toFixed(1) + '%', C.red)}  ${color('Max:', C.dim)} ${color((metrics.maxScore * 100).toFixed(1) + '%', C.green)}`;
    lines.push(color(BOX.vertical, C.magenta) + ' ' + statsRow + ' '.repeat(Math.max(0, 70 - statsRow.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.magenta));

    const reliRow = `    ${color('Consistency:', C.dim)} ${color((metrics.consistency * 100).toFixed(1) + '%', consistencyColor, C.bold)}  ${color('CV:', C.dim)} ${color(cv.toFixed(3), cvColor)}  ${formatBar(metrics.consistency)}`;
    lines.push(color(BOX.vertical, C.magenta) + ' ' + reliRow + ' '.repeat(Math.max(0, 70 - reliRow.replace(/\x1b\[[0-9;]*m/g, '').length)) + ' ' + color(BOX.vertical, C.magenta));

    lines.push(color(boxMid(), C.magenta));
  }

  lines.push(color(boxBot(), C.magenta));
  return lines.join('\n');
}

export function createConsoleReporter(threshold = 0.7): Reporter {
  return {
    format: 'console',

    report(results: SuiteResult): string {
      const lines: string[] = [];

      lines.push('');
      lines.push(color(`  ${bold('AgentLens')} ${color('▸', C.dim)} ${color(results.suite, C.cyan)}`, C.white));
      lines.push('');

      for (let i = 0; i < results.results.length; i++) {
        lines.push(renderScenarioResult(results.results[i], threshold, i));
      }

      lines.push(renderSuiteSummary(results, threshold));
      lines.push('');

      return lines.join('\n');
    },

    reportReliability(results: ReliabilityResult[]): string {
      return renderReliabilityResults(results);
    },
  };
}
