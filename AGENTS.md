## Agent skills

### Issue tracker

GitHub Issues on `DaniDMoura/semestra` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

### Coding standards

Before reviewing changes or marking a PR ready, read `CODING_STANDARDS.md` and run `pnpm verify`.

### Design system

Before creating or modifying screens, themes, or visual components, follow `docs/design-system.md` (Stitch screen index and Dark + White Mode visual verification workflow). In isolated git worktrees, run `pnpm worktree:bootstrap` first to link `node_modules` and `.stitch-ref`.
