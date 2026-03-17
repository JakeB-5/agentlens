// ============================================================
// AgentLens - AI Agent Tool-Call Reliability Testing Framework
// ============================================================

// Core
export { AgentLens } from './core/engine';
export { defineTool, defineScenario, defineSuite } from './core/helpers';

// Types
export type {
  // Tool definitions
  ToolParameter,
  ToolDefinition,
  ToolCall,
  ExpectedToolCall,
  // Scenarios
  Scenario,
  ScenarioSuite,
  // Metrics
  InvocationMetrics,
  SelectionMetrics,
  ParameterMetrics,
  ParameterDetail,
  SequenceMetrics,
  EvaluationMetrics,
  MetricWeights,
  // Results
  EvaluationResult,
  SuiteResult,
  SuiteSummary,
  ReliabilityResult,
  // Provider
  Message,
  ChatRequest,
  ChatResponse,
  LLMProvider,
  // Config
  AgentLensConfig,
  ReliabilityConfig,
  // Reporter
  ReportFormat,
  Reporter,
  // CLI
  CLIOptions,
} from './types';

export {
  DEFAULT_WEIGHTS,
  DEFAULT_PASS_THRESHOLD,
  DEFAULT_MODEL,
  DEFAULT_RETRIES,
  DEFAULT_RETRY_DELAY,
} from './types';

// Providers
export {
  createAnthropicProvider,
  createOpenAIProvider,
  createMockProvider,
} from './providers/index';
export type { AnthropicProviderConfig } from './providers/anthropic';
export type { OpenAIProviderConfig } from './providers/openai';
export type { MockProviderConfig } from './providers/mock';

// Reporters
export {
  createConsoleReporter,
  createJsonReporter,
  createMarkdownReporter,
  createReporter,
} from './reporters/index';

// Evaluators
export {
  evaluateInvocation,
  evaluateSelection,
  evaluateParameters,
  evaluateSequence,
  evaluateToolCalls,
} from './evaluators/index';

// Runners
export { runScenario } from './runners/single';
export { runReliabilityTest } from './runners/reliability';

// Built-in scenarios
export {
  basicSelectionSuite,
  parameterExtractionSuite,
  multiStepSuite,
  edgeCasesSuite,
  getAllBuiltinScenarios,
} from './scenarios/index';
