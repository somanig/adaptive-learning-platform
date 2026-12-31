# Tutor module

## Ownership

The tutor module owns the provider-independent hint request path and the prototype's tutor guardrails: progressive L0–L4 hint selection, safe static fallback hints, child-safety pre-screening, PII redaction, prompt minimisation, deterministic answer-leak detection, output filtering, rate limiting, provenance and metadata-only exchange logging.

It does not own identity, guardian consent, practice sessions, question storage or provider credentials. The caller supplies the provider, feature-flag reader and store. The module has no Gemini, Firebase, database-client or network imports.

## Interfaces

- `TutorProvider` is the single provider boundary. It accepts a typed `TutorHintV1` request and returns a typed status, provider/model identifiers, optional parsed hint, usage and latency metadata.
- `TutorStore` supplies rate-limit consumption and append/read access to metadata-only tutor logs.
- `FlagReader` reads the `tutor.enabled` flag. The module does not own or persist feature flags.
- `InMemoryTutorStore`, `InMemoryFlagReader` and `MockTutorProvider` are deterministic test implementations, not production adapters.

## Off-by-default rule

Every `ask(context)` call reads `tutor.enabled`. Missing, false or unreadable flags refuse the call. A missing provider also refuses. There is no module-level provider or enabled default. The flag must remain off until guardian consent explicitly covers tutoring and the guardrails have been reviewed.

The prototype's five hint levels are retained:

1. L0 — nudge / focus.
2. L1 — concept cue.
3. L2 — strategic step.
4. L3 — partial scaffold with the unknown blanked.
5. L4 — parallel worked solution.

L0–L3 pass through deterministic leak checks for numeric values, number words, fractions, equivalent ratios, arithmetic equation results and direct algebraic expressions. L4 keeps the prototype's parallel-example exemption. Missing authored ladder content uses the matching level's static fallback, never a different level.

Prompts contain only a sanitized question and selected hint guidance. They exclude canonical answers, task identifiers, recommendation identifiers and rate-limit keys. Email, Singapore NRIC/FIN, phone and long numeric identifier patterns are redacted. Distress phrases stop tutoring and return a calm trusted-adult message.

Output is rejected when empty, over 1,200 characters, executable markup, or an answer leak. Rate limits are applied through `TutorStore`. Each exchange attempts exactly one log append. Logs contain metadata and redaction/leak booleans only; they never contain prompt text, answer text, learner identifiers or rate-limit keys.

## Testing

Run `npm run test:tutor`. The suite uses the repository's existing `tsx` dependency and Node's test runner. Tests use in-memory interfaces and make no network calls.
