# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AgentLens is a framework-agnostic toolkit for testing AI agent tool-call reliability. It evaluates how accurately LLM agents invoke tools, select correct tools, pass parameters, and follow expected call sequences. Built in TypeScript (ESM), it provides both a programmatic API and CLI.

## Build & Development Commands

```bash
# Install dependencies
npm install

# Type-check (no emit)
npx tsc --noEmit

# Build to dist/
npm run build

# Run all tests
npx vitest run --no-cache

# Run a single test file
npx vitest run tests/evaluators/invocation.test.ts --no-cache

# Run tests in watch mode
npx vitest

# Run CLI in dev mode
npm run cli -- run --provider anthropic --model claude-sonnet-4-20250514
```

## Architecture

```
src/
├── types.ts              # All shared types, interfaces, and constants
├── index.ts              # Public API re-exports
├── core/
│   ├── engine.ts         # AgentLens class (main entry point)
│   └── helpers.ts        # defineTool/defineScenario/defineSuite helpers
├── evaluators/           # 4-layer evaluation pipeline
│   ├── invocation.ts     # Tool invocation F1 (TP/FP/FN)
│   ├── selection.ts      # Tool selection accuracy (positional)
│   ├── parameters.ts     # Parameter accuracy (deep equality)
│   ├── sequence.ts       # Sequence matching (LCS algorithm)
│   └── index.ts          # Combined evaluateToolCalls()
├── providers/            # LLM provider adapters
│   ├── mock.ts           # Pattern-based mock (for testing)
│   ├── anthropic.ts      # Anthropic Claude (input_schema format)
│   └── openai.ts         # OpenAI (function calling format)
├── runners/
│   ├── single.ts         # Single scenario execution
│   └── reliability.ts    # N-run variance analysis
├── reporters/
│   ├── console.ts        # ANSI terminal output (no chalk)
│   ├── json.ts           # Machine-readable JSON
│   └── markdown.ts       # Markdown tables
├── scenarios/            # Built-in test scenario suites
│   ├── basic-selection.ts
│   ├── parameter-extraction.ts
│   ├── multi-step.ts
│   └── edge-cases.ts
└── cli/
    └── index.ts          # Commander-based CLI
```

## Key Design Decisions

- **4-layer evaluation pipeline**: Invocation (should a tool be called?) → Selection (which tool?) → Parameters (correct args?) → Sequence (right order?). Each layer produces independent metrics combined via configurable weights.
- **LCS for sequence matching**: Uses Longest Common Subsequence algorithm rather than exact order matching, allowing partial credit for partially-correct orderings.
- **Provider abstraction**: The `LLMProvider` interface (`chat(request) → response`) keeps evaluation logic completely decoupled from specific LLM APIs.
- **Mock provider for testing**: All tests use the mock provider (pattern → response mapping), never calling real APIs. Tests must remain deterministic and offline.
- **ANSI-only console output**: Console reporter uses raw ANSI escape codes instead of chalk/picocolors to keep dependencies minimal.
- **ESM-only**: The project is `"type": "module"` throughout. No CJS compatibility layer.

## Scoring

Default metric weights (configurable via `AgentLensConfig.weights`):
- Invocation F1: 0.25
- Selection Accuracy: 0.30
- Parameter Accuracy: 0.30
- Sequence Score: 0.15
- Pass threshold: 0.70
