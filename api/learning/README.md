# Learning engine

This folder is the first isolated TypeScript learning-engine boundary. It has no Firestore, Gemini, browser or network dependency.

## Ownership

The module records attempt evidence and derives an objective-level learning state. It does not serve questions or connect to the practice API yet.

## Interfaces

- `AttemptsReader` reads attempts for one learner and objective.
- `MasteryStore` reads and writes the current objective mastery state.
- `InMemoryLearningStore` implements both interfaces for tests and local simulations.

## Mastery rules

- Generated practice can move a learner towards mastery, but cannot confirm mastery.
- Only a correct, unassisted check using a reviewed-bank item confirms mastery.
- A later incorrect reviewed-bank check schedules a revisit.
- There are no streak penalties, rankings or ability labels.

## Tests

Run from the repository root:

```sh
npx tsx --test api/learning/tests/*.test.ts
```

## Port status

This is a foundation, not the complete prototype port. The full prototype state-transition, diagnostic and recommendation modules and calibrated P6 selector still need to be ported behind these interfaces. The existing prototype tests have not yet been moved or run in this folder.
