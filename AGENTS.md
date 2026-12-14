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

Before creating or modifying screens, themes, or visual components, read `docs/design-system.md` and inspect the authoritative Google Stitch screen (`projects/808615340233074606`, screen IDs indexed in `docs/design-system.md`) visually — when Stitch returns HTML without a screenshot, render it to `.stitch-ref/*.png` via `pnpm screenshot -- --render-html`. Before completing any UI ticket or marking a PR ready, run `pnpm build && pnpm screenshot` and visually compare the rendered Dark + White Mode PNGs in `.screenshots/` against `.stitch-ref/*.png` with `read_file`.
