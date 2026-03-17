import type { Reporter, SuiteResult, ReliabilityResult } from '../types';

export function createJsonReporter(): Reporter {
  return {
    format: 'json',

    report(results: SuiteResult): string {
      return JSON.stringify(results, null, 2);
    },

    reportReliability(results: ReliabilityResult[]): string {
      return JSON.stringify(results, null, 2);
    },
  };
}
