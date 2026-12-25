---
name: principles
description: Engineering judgment principles for working in this repo — fixing root causes, proving work with the real artifact, testing behavior not implementation, type-system discipline, boundary discipline, subtraction before addition, idempotency, design-space exploration, and more. Load the relevant reference when a decision feels like a matter of taste.
---

# Engineering principles

Each principle below is a one-line trigger with a link to its full text in `references/`. Read the linked file when the trigger matches; don't load all of them.

- [attack-the-premise](references/attack-the-premise.md) — two or more fixes sharing a premise failed the same gate; write the premise down and test it directly.
- [boundary-discipline](references/boundary-discipline.md) — validation, error handling, framework adapters: guard at system boundaries, trust internal types.
- [build-the-lever](references/build-the-lever.md) — non-trivial or repeated work: build the tool/script/skill that proves or does it.
- [encode-lessons-in-structure](references/encode-lessons-in-structure.md) — you're writing the same instruction twice; make it a lint, check, script, or test.
- [exhaust-the-design-space](references/exhaust-the-design-space.md) — novel UI interaction or architecture with no precedent: prototype 2–3 competing options side by side.
- [experience-first](references/experience-first.md) — product/UX/scope tradeoffs: polished fewer features over rough many.
- [explain-the-number](references/explain-the-number.md) — before trusting/reporting a measurement (speedup, regression, eval): find what limits it and rule out wrong measurements.
- [fix-root-causes](references/fix-root-causes.md) — debugging: trace to the first place the system went wrong and fix there.
- [foundational-thinking](references/foundational-thinking.md) — before writing logic: choose core types/data structures so downstream code becomes obvious.
- [guard-the-context-window](references/guard-the-context-window.md) — context filling up: route bulk to subagents/summaries, not raw payloads.
- [laziness-protocol](references/laziness-protocol.md) — refactoring or tempted to add abstractions: deletion and the smallest change win.
- [make-operations-idempotent](references/make-operations-idempotent.md) — commands/lifecycle/loops amid crashes and retries: converge to the same end state.
- [migrate-callers-then-delete-legacy-apis](references/migrate-callers-then-delete-legacy-apis.md) — introducing a new internal API: migrate callers and delete the old one in the same wave.
- [minimize-reader-load](references/minimize-reader-load.md) — code that's hard to trace: collapse one-caller wrappers and shrink mutable scope.
- [model-the-domain](references/model-the-domain.md) — stateful logic, branching, or repeated shape assumptions across files.
- [never-block-on-the-human](references/never-block-on-the-human.md) — tempted to ask "should I?" on reversible work: proceed and state the assumption.
- [outcome-oriented-execution](references/outcome-oriented-execution.md) — planned rewrites/migrations: converge on target architecture, don't preserve intermediate states with throwaway compat code.
- [prove-it-works](references/prove-it-works.md) — before declaring done: verify against the real artifact (run it, read the value, inspect the diff).
- [redesign-from-first-principles](references/redesign-from-first-principles.md) — integrating a new requirement into an existing design.
- [separate-before-serializing-shared-state](references/separate-before-serializing-shared-state.md) — concurrent writers to the same file/branch/key/state: eliminate sharing first.
- [sequence-verifiable-units](references/sequence-verifiable-units.md) — multi-step work: break into units that each end in a verifiable state.
- [subtract-before-you-add](references/subtract-before-you-add.md) — sequencing an addition/rewrite: remove dead code and stub references first.
- [test-behavior-not-implementation](references/test-behavior-not-implementation.md) — writing or changing tests: assert what users observe.
- [type-system-discipline](references/type-system-discipline.md) — designing types/signatures: make illegal states unrepresentable, parse at boundaries, derive from schemas.

Also see `AGENTS.md` working rules ("Fix code, not tests/checks", "Shortcuts compound; leave the camp cleaner", "Update the docs as you go", "Verify before claiming done").
