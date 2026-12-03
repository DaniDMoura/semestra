# Coding Standards

Review-stage standards for `semestra`. Tooling (`pnpm lint`, `pnpm typecheck`, `pnpm test`) enforces syntax, types, and unit/integration behavior; this document covers judgement calls.

## Domain & Shared Primitives

- Keep shared domain primitives in their single source of truth:
  - Local ISO date parsing/formatting in [`src/domain/formatters.ts`](src/domain/formatters.ts) (`formatarDataIsoLocal`, `parseIsoLocal`, `formatarDataDDMMYYYY`).
  - `Situação da Matéria` sets in [`src/domain/types.ts`](src/domain/types.ts) (`SITUACOES_QUE_SOMAM_HORAS`, `SITUACOES_QUE_ENTRAM_NO_CR`).
  - Whenever an edit changes absences, grades, `modoMedia`, or `regrasAprovacao` on an active `Semestre`, recompute `Situação da Matéria` via `recalcularSituacaoMateria` in [`src/storage/semestra-repository.ts`](src/storage/semestra-repository.ts) so `Reprovado por falta` precedence and grade transitions stay consistent.

## Component Decomposition

- When a view component grows past ~400 lines or mixes a main screen with self-contained modals/forms, extract the modal or form into its own component file instead of extending the monolith.

## Async UI Tests

- In Testing Library tests backed by `fake-indexeddb`, assert state changes after user actions with `waitFor` or `findBy*` — never synchronous `getBy*` on an already-mounted element whose text updates asynchronously.
