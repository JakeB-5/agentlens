import type { Reporter, ReportFormat } from '../types';
import { createConsoleReporter } from './console';
import { createJsonReporter } from './json';
import { createMarkdownReporter } from './markdown';

export { createConsoleReporter } from './console';
export { createJsonReporter } from './json';
export { createMarkdownReporter } from './markdown';

export function createReporter(format: ReportFormat, threshold?: number): Reporter {
  switch (format) {
    case 'console':
      return createConsoleReporter(threshold);
    case 'json':
      return createJsonReporter();
    case 'markdown':
      return createMarkdownReporter(threshold);
    default: {
      const _exhaustive: never = format;
      throw new Error(`Unknown report format: ${String(_exhaustive)}`);
    }
  }
}
