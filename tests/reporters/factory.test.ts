import { describe, it, expect } from 'vitest';
import { createReporter } from '../../src/reporters/index';

describe('createReporter factory', () => {
  it('returns a reporter with format console for "console"', () => {
    const reporter = createReporter('console');
    expect(reporter.format).toBe('console');
    expect(typeof reporter.report).toBe('function');
  });

  it('returns a reporter with format json for "json"', () => {
    const reporter = createReporter('json');
    expect(reporter.format).toBe('json');
    expect(typeof reporter.report).toBe('function');
  });

  it('returns a reporter with format markdown for "markdown"', () => {
    const reporter = createReporter('markdown');
    expect(reporter.format).toBe('markdown');
    expect(typeof reporter.report).toBe('function');
  });

  it('passes threshold to console reporter', () => {
    // The threshold affects pass/fail coloring; creation should not throw
    const reporter = createReporter('console', 0.8);
    expect(reporter.format).toBe('console');
  });

  it('throws for unknown format', () => {
    // Cast to bypass TypeScript's type-checking for this negative test
    expect(() => createReporter('xml' as never)).toThrow();
  });

  it('all returned reporters have a report() function', () => {
    for (const fmt of ['console', 'json', 'markdown'] as const) {
      const reporter = createReporter(fmt);
      expect(typeof reporter.report).toBe('function');
    }
  });
});
