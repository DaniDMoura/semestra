# Semestra — Design System & Screen Reference (v1.1)

- **Stitch Project:** `Semestra Academic Planner` (`projects/808615340233074606`, theme `Semestra v1.1 — Nocturne Bento & Midnight Blue`)
- **Aesthetic:** Nocturne Bento & Midnight Blue — dark obsidian canvas (`bg-canvas`, `#0B0B0D`) as default theme paired with warm off-white bento cards (`bg-offwhite text-on-offwhite`, `#EEEDE9`) for primary metrics and subject rows, deep charcoal (`bg-charcoal`, `#18191C`) for status strips/tab tracks/accordions, and Deep Midnight Blue (`bg-navy`, `#071732`) for focus containers (`aulas de hoje` + `onde focar agora`). Flat elevation (no drop shadows, glassmorphism, or `backdrop-blur`). Light Mode remains available in `Ajustes` as a clean light-canvas counterpart (`bg-canvas-light` `#F4F3EF`, `bg-white`/`bg-offwhite` cards, `bg-navy` focus containers).
- **Typography:**
  - `font-display` / `font-headline`: **Mulish** (lowercase editorial page titles: `resumo`, `grade & agenda`, `curso`, `histórico & cr`, `ajustes`).
  - `font-title` / `font-body` / `font-label`: **Radio Canada Big**.
  - `font-metric`: **Spline Sans Mono** (`tabular-nums`).
- **Single sources of truth (do not duplicate values here):**
  - Color, typography, spacing, border-radius, and motion tokens: [`tailwind.config.ts`](../tailwind.config.ts) (`darkMode: 'class'`). Never hardcode arbitrary `[#HEX]` classes in components (enforced by `pnpm lint:conventions`).
  - Canonical `Matéria` icons (`ICONES_MATERIA`): [`src/domain/types.ts`](../src/domain/types.ts)
  - Canonical domain vocabulary: [`GLOSSARY.md`](../GLOSSARY.md)

---

## 1. Visual & Formatting Conventions

- **Motion:** Use explicit transition properties (`transition-colors`, `transition-opacity`) with `duration-state-change` (`120ms`) / `ease-state-change`.
- **Icons:** `Material Symbols Outlined` (`wght 250`); active nav icons use `filled` (`FILL 1, wght 300`).
- **Formatting (pt-BR):**
  - Decimal comma for grades/CR (`7,84`, `6,0`, `+0,18`).
  - Course hours with `h` (`1.920h / 3.200h`, `1.800h matérias + 120h compl.`).
  - Dates `dd/mm` or `dd/mm/yyyy`.

---

## 2. Navigation Shells & Component Patterns

- **Mobile Shell (`max-w-md mx-auto`):**
  - No bulky sticky top bar: top-level pages open directly with eyebrow `semestra · <semestre> · <faculdade>`, lowercase Mulish `h1`, and stacked circular `+` (`bg-offwhite`) and `settings` (`bg-charcoal-elevated`) buttons.
  - Fixed 4-tab bottom bar (`início`, `grade`, `curso`, `histórico`) on `bg-canvas border-t border-outline-dark`; active tab uses `text-on-canvas` + filled icon.
  - Task-flow routes (`/materias/nova`, `/materias/[id]/editar`, `/semestres/fechar`, `/curso/importar`) omit the mobile bottom bar and use contextual back headers.
- **Desktop Shell (`1024px+`):**
  - Persistent left rail (`w-64 bg-canvas border-r border-outline-dark`) with brand identity, interactive semester trigger, and 4 pill nav items (`rounded-full bg-offwhite text-on-offwhite` when active).
- **Component Patterns:**
  - **Segmented Pill Tabs:** `grid grid-cols-2 p-1 rounded-full bg-charcoal`; active segment `rounded-full bg-offwhite text-on-offwhite`.
  - **Primary Metric Bento Cards:** `rounded-xl bg-offwhite text-on-offwhite p-gutter-lg` (light mode: `bg-white border border-outline-light`).
  - **Focus / Hero Containers:** `rounded-2xl bg-navy text-on-navy p-gutter-lg` with `bg-blue-mid` pills and `bg-blue-deep` nested highlight blocks.
  - **Subject Rows:** `rounded-xl bg-offwhite text-on-offwhite p-gutter-lg` with circular Midnight Blue (`bg-navy`/`bg-blue-mid`/`bg-blue-slate`) icon badge and `font-metric text-metric-lg text-navy` grade.

---

## 3. Screen Inventory

| Route | Stitch `screenId` (Mobile / Desktop) | Key Stitch v1.1 Visual Structure |
|---|---|---|
| `/` (**Início**) | `node_5418170190967356610` / `node_2044735657552820642` | Segmented tabs (`visão geral` / `matérias`) → charcoal status pill with overlapping subject avatars → asymmetric 5/7 bento rows (`cr atual` + `progresso do curso`, `cr projetado` + `sua semana` 6-bar pill chart) → `bg-navy` focus card (`aulas de hoje` + `onde focar agora`) → `bg-offwhite` subject rows |
| `/grade` (**Grade & Agenda**) | `node_10886269535274971082` / `node_14761099712320367873` | Segmented tabs (`grade semanal` / `agenda`) → `bg-navy` today highlight card + `bg-offwhite` day cards / monthly calendar + chronological agenda cards |
| `/curso` (**Curso**) | `node_12160803658241069174`, `node_17092382128439987600`, `node_13590737290049532090` / `node_14733388700325074901`, `node_1944676457961024766` | Segmented tabs (`grade curricular` / `horas complementares`) → AI import (`bg-navy`) & export (`bg-charcoal`) pills → 4/4/4 bento metrics → filter pills → charcoal period accordions (`fluxograma` grid on desktop) |
| `/curso/importar` (**Importar Matriz**) | `node_5213160874126277334` | Back header + 3-step AI import wizard (`Prompt` → `Colar JSON` → `Pré-visualização`) |
| `/historico` (**Histórico & CR**) | `node_9116383391341831693` / `node_10250141079694466892` | 6/6 `bg-offwhite` CR & hours cards → `bg-offwhite` CR evolution pill bar chart → `bg-navy` active semester (`fechar semestre`) + `+ lançar histórico rápido` → archived semester accordions |
| `/ajustes` (**Ajustes**) | `node_18356702890834892264` / `node_18277225110766996453` | Theme segmented pill (`Claro`/`Escuro`/`Sistema`), `bg-offwhite` course & approval rules cards, `bg-navy` active semester card, `bg-charcoal` backup & danger zone cards (multi-university controls omitted per v1.1 scope) |
| `/materias/[id]` (**Detalhe**) | `node_1380626146878010702` | Back header + `bg-navy` subject hero + 3-tab pill switcher (`notas`, `faltas`, `tarefas & info`) |
| `/materias/nova`, `/materias/[id]/editar` | `node_2364493854419063352` | Back header + Matrix Picker + `bg-offwhite` / `bg-charcoal` form sections |
| `/semestres/fechar` | `node_2154915924550470855` | Back header + 3-step pill stepper (`1. notas` → `2. impacto cr` → `3. próximo`) |
| Onboarding | `node_18103398847219567133` | Centered Nocturne Bento welcome card with `bg-offwhite` form card + demo/import/skip actions |
