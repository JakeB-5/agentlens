import { describe, it, expect } from 'vitest';
import { evaluateParameters } from '../../src/evaluators/parameters';
import type { ToolCall, ExpectedToolCall } from '../../src/types';

describe('evaluateParameters', () => {
  it('all parameters correct', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10 } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10 } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(2);
    expect(result.correct).toBe(2);
    expect(result.missing).toBe(0);
    expect(result.extra).toBe(0);
    expect(result.wrongValue).toBe(0);
    expect(result.accuracy).toBe(1);
    expect(result.details).toHaveLength(2);
    expect(result.details.every((d) => d.status === 'correct')).toBe(true);
  });

  it('missing parameters - expected keys absent from actual', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } }, // limit missing
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10 } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(2);
    expect(result.correct).toBe(1);
    expect(result.missing).toBe(1);
    expect(result.accuracy).toBe(0.5);

    const missingDetail = result.details.find((d) => d.status === 'missing');
    expect(missingDetail).toBeDefined();
    expect(missingDetail?.paramName).toBe('limit');
  });

  it('extra parameters - actual has keys not in expected (full match mode)', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10, offset: 0 } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10 } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(2);
    expect(result.correct).toBe(2);
    expect(result.extra).toBe(1);
    // accuracy is based on correct/totalExpected only
    expect(result.accuracy).toBe(1);

    const extraDetail = result.details.find((d) => d.status === 'extra');
    expect(extraDetail).toBeDefined();
    expect(extraDetail?.paramName).toBe('offset');
  });

  it('wrong value parameters', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'wrong_query', limit: 5 } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10 } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(2);
    expect(result.correct).toBe(0);
    expect(result.wrongValue).toBe(2);
    expect(result.accuracy).toBe(0);
    expect(result.details.every((d) => d.status === 'wrong_value')).toBe(true);
  });

  it('nested object parameters - deep equality check', () => {
    const actual: ToolCall[] = [
      {
        tool: 'create_record',
        parameters: {
          data: { name: 'Alice', address: { city: 'Seoul', zip: '12345' } },
        },
      },
    ];
    const expected: ExpectedToolCall[] = [
      {
        tool: 'create_record',
        parameters: {
          data: { name: 'Alice', address: { city: 'Seoul', zip: '12345' } },
        },
      },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.correct).toBe(1);
    expect(result.accuracy).toBe(1);
  });

  it('nested object parameters - deep mismatch', () => {
    const actual: ToolCall[] = [
      {
        tool: 'create_record',
        parameters: {
          data: { name: 'Alice', address: { city: 'Busan', zip: '12345' } },
        },
      },
    ];
    const expected: ExpectedToolCall[] = [
      {
        tool: 'create_record',
        parameters: {
          data: { name: 'Alice', address: { city: 'Seoul', zip: '12345' } },
        },
      },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.correct).toBe(0);
    expect(result.wrongValue).toBe(1);
    expect(result.accuracy).toBe(0);
  });

  it('partial match mode - extra keys not penalised', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello', limit: 10, offset: 99, verbose: true } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' }, partialMatch: true },
    ];

    const result = evaluateParameters(actual, expected);

    // Only 'query' is expected; extra keys are not penalised in partial mode
    expect(result.totalExpected).toBe(1);
    expect(result.correct).toBe(1);
    expect(result.extra).toBe(0);
    expect(result.accuracy).toBe(1);
  });

  it('empty parameters - no expectations, contributes nothing', () => {
    const actual: ToolCall[] = [
      { tool: 'ping', parameters: {} },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'ping', parameters: {} },
    ];

    const result = evaluateParameters(actual, expected);

    // No expected keys -> nothing evaluated -> accuracy defaults to 1
    expect(result.totalExpected).toBe(0);
    expect(result.correct).toBe(0);
    expect(result.accuracy).toBe(1);
    expect(result.details).toHaveLength(0);
  });

  it('no parameters defined in expected - treated same as empty', () => {
    const actual: ToolCall[] = [
      { tool: 'ping', parameters: { unused: 'value' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'ping' }, // parameters undefined
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(0);
    expect(result.accuracy).toBe(1);
  });

  it('mixed correct/wrong/missing parameters', () => {
    const actual: ToolCall[] = [
      { tool: 'create_task', parameters: { title: 'Buy milk', priority: 'high' } },
      // 'due_date' is missing, 'priority' is wrong below
    ];
    const expected: ExpectedToolCall[] = [
      {
        tool: 'create_task',
        parameters: { title: 'Buy milk', priority: 'low', due_date: '2024-01-01' },
      },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(3);
    expect(result.correct).toBe(1);   // title
    expect(result.wrongValue).toBe(1); // priority
    expect(result.missing).toBe(1);    // due_date
    expect(result.accuracy).toBeCloseTo(1 / 3);
  });

  it('tool name mismatch at same position - skipped entirely', () => {
    const actual: ToolCall[] = [
      { tool: 'wrong_tool', parameters: { query: 'hello' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
    ];

    const result = evaluateParameters(actual, expected);

    // Different tools at same index -> parameter evaluation skipped
    expect(result.totalExpected).toBe(0);
    expect(result.accuracy).toBe(1);
    expect(result.details).toHaveLength(0);
  });

  it('multiple tool calls with mixed outcomes', () => {
    const actual: ToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/correct.txt' } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'search', parameters: { query: 'hello' } },
      { tool: 'read_file', parameters: { path: '/tmp/correct.txt' } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.totalExpected).toBe(2);
    expect(result.correct).toBe(2);
    expect(result.accuracy).toBe(1);
  });

  it('array parameters - deep equality', () => {
    const actual: ToolCall[] = [
      { tool: 'batch_process', parameters: { ids: [1, 2, 3] } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'batch_process', parameters: { ids: [1, 2, 3] } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.correct).toBe(1);
    expect(result.accuracy).toBe(1);
  });

  it('array parameters - order matters', () => {
    const actual: ToolCall[] = [
      { tool: 'batch_process', parameters: { ids: [3, 2, 1] } },
    ];
    const expected: ExpectedToolCall[] = [
      { tool: 'batch_process', parameters: { ids: [1, 2, 3] } },
    ];

    const result = evaluateParameters(actual, expected);

    expect(result.correct).toBe(0);
    expect(result.wrongValue).toBe(1);
  });
});
