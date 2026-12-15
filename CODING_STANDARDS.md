# Coding Standards

Judgement-call standards for code review. Mechanical checks (lint, TypeScript, arbitrary Tailwind hex classes, raw hex literals, undefined typography tokens, deprecated color aliases, retired fonts, and avoided `GLOSSARY.md` terms) are enforced automatically by `pnpm verify` and CI.

## Architecture & Module Boundaries

- **Split storage by domain area.** Keep `src/storage/semestra-repository.ts` as a thin composition root; place new aggregate persistence helpers in dedicated modules under `src/storage/` rather than growing a single repository factory monolithically.
- **Centralize pure domain logic in `src/domain/`.** Graph algorithms (e.g., prerequisite cycle detection), academic formulas, canonical enum-to-label / status-to-badge class maps, and bidirectional pt-BR formatters/parsers (any input accepting formatted pt-BR numbers like `3.200h` or `6,0` must use a shared parser in `src/domain/formatters.ts`) belong in `src/domain/` and should be reused across UI components and I/O layers instead of reimplemented per view.
- **Preserve local-first & ADR boundaries.** All state persists locally in IndexedDB (`docs/adr/0001-local-first-indexeddb-storage.md`), curriculum catalog stays separate from enrolled subjects (`docs/adr/0002-separate-curriculum-matrix-from-enrolled-subjects.md`), and AI import stays BYO-chatbot (`docs/adr/0003-byo-chatbot-curriculum-import.md`).

## UI & Visual Consistency

- **Design system tokens.** Follow `docs/design-system.md`: flat elevation (borders over shadows), semantic tokens from `tailwind.config.ts`, pt-BR formatting (`7,5`, `60h`), and `<MotionConfig reducedMotion="user">`-respecting subtle animations.
- **Visual verification on UI changes.** Whenever a PR changes layout, theme polarity, typography, or shared visual components, capture and inspect real screenshots (`pnpm build && pnpm screenshot`) against the Stitch reference screens before marking the PR ready.
- **Domain terminology.** Use canonical terms from `GLOSSARY.md` consistently in UI copy, labels, and tests.

## Testing

- **Test observable behavior through real boundaries.** Prefer integration tests mounting views inside `SemestraProvider` backed by `createSemestraRepository` + `fake-indexeddb` over mocking context or repository internals.

## Releases

- **Never rename Release Please PRs manually.** Editing the title/body of a Release Please PR without updating `.release-please-manifest.json`, `package.json`, and `CHANGELOG.md` creates a tag/manifest mismatch and causes Release Please to lose its release boundary. Follow Conventional Commits (`feat:` -> minor, `fix:` -> patch), or add a `Release-As: X.Y.Z` commit footer on `main` when an explicit version override is needed.
