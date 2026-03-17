// ============================================================
// Tool Definitions
// ============================================================

export interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  enum?: string[];
  default?: unknown;
  items?: ToolParameter;
  properties?: Record<string, ToolParameter>;
  required?: string[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, ToolParameter>;
    required?: string[];
  };
}

// ============================================================
// Tool Calls
// ============================================================

export interface ToolCall {
  tool: string;
  parameters: Record<string, unknown>;
}

export interface ExpectedToolCall {
  tool: string;
  parameters?: Record<string, unknown>;
  /** Allow partial parameter matching (only check specified keys) */
  partialMatch?: boolean;
}

// ============================================================
// Scenarios
// ============================================================

export interface Scenario {
  name: string;
  description?: string;
  tools: ToolDefinition[];
  prompt: string;
  expectedToolCalls: ExpectedToolCall[];
  /** System prompt to prepend */
  systemPrompt?: string;
  /** Tags for filtering scenarios */
  tags?: string[];
}

export interface ScenarioSuite {
  name: string;
  description?: string;
  scenarios: Scenario[];
  /** Default tools for all scenarios in this suite */
  defaultTools?: ToolDefinition[];
  /** Default system prompt for all scenarios */
  defaultSystemPrompt?: string;
}

// ============================================================
// Evaluation Metrics
// ============================================================

export interface InvocationMetrics {
  /** True positives: agent correctly called a tool */
  truePositives: number;
  /** False positives: agent called a tool when it shouldn't have */
  falsePositives: number;
  /** False negatives: agent didn't call a tool when it should have */
  falseNegatives: number;
  /** Precision = TP / (TP + FP) */
  precision: number;
  /** Recall = TP / (TP + FN) */
  recall: number;
  /** F1 = 2 * (precision * recall) / (precision + recall) */
  f1: number;
}

export interface SelectionMetrics {
  /** Number of correctly selected tools */
  correct: number;
  /** Total expected tool calls */
  total: number;
  /** Accuracy = correct / total */
  accuracy: number;
  /** Details of mismatches */
  mismatches: Array<{
    expected: string;
    actual: string | null;
    index: number;
  }>;
}

export interface ParameterMetrics {
  /** Total expected parameters across all tool calls */
  totalExpected: number;
  /** Correctly matched parameters */
  correct: number;
  /** Missing parameters (expected but not provided) */
  missing: number;
  /** Extra parameters (provided but not expected) */
  extra: number;
  /** Wrong value parameters */
  wrongValue: number;
  /** Accuracy = correct / totalExpected */
  accuracy: number;
  /** Per-tool-call parameter details */
  details: ParameterDetail[];
}

export interface ParameterDetail {
  toolName: string;
  paramName: string;
  expected: unknown;
  actual: unknown;
  status: 'correct' | 'wrong_value' | 'missing' | 'extra';
}

export interface SequenceMetrics {
  /** Length of longest common subsequence */
  lcsLength: number;
  /** Expected sequence length */
  expectedLength: number;
  /** Actual sequence length */
  actualLength: number;
  /** Score = LCS / max(expected, actual) */
  score: number;
  /** Expected tool sequence */
  expectedSequence: string[];
  /** Actual tool sequence */
  actualSequence: string[];
}

export interface EvaluationMetrics {
  invocation: InvocationMetrics;
  selection: SelectionMetrics;
  parameters: ParameterMetrics;
  sequence: SequenceMetrics;
  /** Weighted overall score (0-1) */
  overallScore: number;
}

export interface MetricWeights {
  invocation: number;
  selection: number;
  parameters: number;
  sequence: number;
}

// ============================================================
// Evaluation Results
// ============================================================

export interface EvaluationResult {
  scenario: string;
  scenarioDescription?: string;
  metrics: EvaluationMetrics;
  actual: ToolCall[];
  expected: ExpectedToolCall[];
  durationMs: number;
  error?: string;
  /** Provider/model info */
  provider: string;
  model: string;
}

export interface SuiteResult {
  suite: string;
  results: EvaluationResult[];
  summary: SuiteSummary;
  durationMs: number;
}

export interface SuiteSummary {
  totalScenarios: number;
  passed: number;
  failed: number;
  averageScore: number;
  averageMetrics: {
    invocationF1: number;
    selectionAccuracy: number;
    parameterAccuracy: number;
    sequenceScore: number;
  };
}

// ============================================================
// Reliability Testing
// ============================================================

export interface ReliabilityResult {
  scenario: string;
  iterations: number;
  metrics: {
    meanScore: number;
    standardDeviation: number;
    minScore: number;
    maxScore: number;
    /** Percentage of runs with identical tool call patterns */
    consistency: number;
    /** Coefficient of variation (stdDev / mean) */
    coefficientOfVariation: number;
  };
  iterationResults: EvaluationResult[];
}

// ============================================================
// Provider Interface
// ============================================================

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: Message[];
  tools: ToolDefinition[];
}

export interface ChatResponse {
  toolCalls: ToolCall[];
  content?: string;
}

export interface LLMProvider {
  name: string;
  chat(request: ChatRequest): Promise<ChatResponse>;
}

// ============================================================
// Configuration
// ============================================================

export interface AgentLensConfig {
  provider: LLMProvider;
  model?: string;
  /** Weights for composite score (must sum to 1.0) */
  weights?: MetricWeights;
  /** Pass threshold (0-1) for pass/fail determination */
  passThreshold?: number;
  /** Number of retries on provider errors */
  retries?: number;
  /** Delay between retries in ms */
  retryDelay?: number;
}

export interface ReliabilityConfig {
  /** Number of iterations */
  iterations: number;
  /** Delay between iterations in ms */
  delay?: number;
  /** Run iterations in parallel */
  parallel?: boolean;
  /** Max concurrent parallel runs */
  concurrency?: number;
}

// ============================================================
// Reporter Interface
// ============================================================

export type ReportFormat = 'console' | 'json' | 'markdown';

export interface Reporter {
  format: ReportFormat;
  report(results: SuiteResult): string;
  reportReliability?(results: ReliabilityResult[]): string;
}

// ============================================================
// CLI Types
// ============================================================

export interface CLIOptions {
  provider: string;
  model: string;
  scenarios?: string;
  reliability?: number;
  format: ReportFormat;
  output?: string;
  threshold?: number;
  verbose?: boolean;
}

// ============================================================
// Constants
// ============================================================

export const DEFAULT_WEIGHTS: MetricWeights = {
  invocation: 0.25,
  selection: 0.30,
  parameters: 0.30,
  sequence: 0.15,
};

export const DEFAULT_PASS_THRESHOLD = 0.7;
export const DEFAULT_MODEL = 'claude-sonnet-4-20250514';
export const DEFAULT_RETRIES = 2;
export const DEFAULT_RETRY_DELAY = 1000;
