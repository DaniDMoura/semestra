# Semestra — Design System & Screen Reference (v1.1.1)

- **Stitch Project:** `Semestra Academic Planner` (`projects/808615340233074606`, theme `semestra v1.1 — Nocturne Bento & Forest Green`)
- **Aesthetic:** Nocturne Bento & Forest Green — deep forest-black canvas (`bg-canvas`, `#090D0B`) as default theme paired with warm stone off-white bento cards (`bg-offwhite text-on-offwhite`, `#F2EFE9`) for primary metrics and subject rows, deep forest charcoal (`bg-charcoal`, `#131A16` / `bg-charcoal-elevated`, `#1C2620`) for status strips/tab tracks/accordions, monochromatic **Forest Green** (`bg-navy`, `#0A291E` through `#E6F7F0`) for focus containers (`onde focar agora`, `hoje`, `semestre ativo`), and a unified **Alert Red** (`text-danger`, `#F67074` on dark surfaces). Flat elevation (no drop shadows, glassmorphism, or `backdrop-blur`).
- **White Mode (Tema Claro):** Available via `claro | escuro` switcher in `Ajustes` (default: `escuro`). Clean warm-white counterpart: canvas `#F7F6F2` (`bg-canvas-light`), pure white cards (`bg-white` with `border-outline-light` `#D5D2CA`), **Forest Green** (`bg-navy`, `#0A291E` with white ink) preserved on focus/hero containers, and AA-accessible darkened Alert Red (`#C93237`) on light surfaces.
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
  - No bulky sticky top bar: top-level pages open directly with eyebrow `semestra · <semestre> · <faculdade>`, lowercase Mulish `h1`, and **horizontal** side-by-side circular buttons (`settings` à esquerda em `bg-charcoal-elevated` / `bg-offwhite` e `+` à direita em `bg-offwhite` / `bg-navy`; na rota `/ajustes`, `+` à esquerda e fechar `X` à direita).
  - Fixed 4-tab bottom bar (`início`, `grade`, `curso`, `histórico`) on `bg-canvas border-t border-outline-dark`; active tab uses `text-on-canvas` + filled icon.
  - Task-flow routes (`/materias/nova`, `/materias/[id]/editar`, `/semestres/fechar`, `/curso/importar`) omit the mobile bottom bar and use contextual back/close headers.
- **Desktop Shell (`1024px+`):**
  - Persistent left rail (`w-64 bg-canvas border-r border-outline-dark`) with brand identity, interactive semester trigger, and 4 pill nav items (`rounded-full bg-offwhite text-on-offwhite` when active).
  - **Inline Header Slot (`DesktopHeaderSlot`)**: top-level headers include a bottom divider (`lg:border-b border-outline-light dark:border-outline-dark`) and an inline right-aligned slot on the same row as `h1` for screen controls (segmented pill switchers, action pills, and summary pills) placed immediately to the left of the horizontal action buttons (`settings` + `+`, or `+` + `X` on `/ajustes`). When a view is mounted outside `AppShell`, `DesktopHeaderSlot` renders nothing to avoid duplication in isolated view tests.
- **Component Patterns:**
  - **Segmented Pill Tabs:** `grid grid-cols-2 p-1 rounded-full bg-charcoal`; active segment `rounded-full bg-offwhite text-on-offwhite`.
  - **Primary Metric Bento Cards:** `rounded-xl bg-offwhite text-on-offwhite p-gutter-lg` (light mode: `bg-white border border-outline-light`).
  - **Focus / Hero Containers:** `rounded-2xl bg-navy text-on-navy p-gutter-lg` with `bg-blue-mid` pills and `bg-blue-deep` nested highlight blocks.
  - **Subject Rows:** `rounded-xl bg-offwhite text-on-offwhite p-gutter-lg` with circular Forest Green (`bg-navy`/`bg-blue-mid`/`bg-blue-slate`) icon badge and `font-metric text-metric-lg text-navy` grade.

---

## 3. Screen Inventory (23 Authoritative `semestra v1.1` Stitch Screens)

| Route | Stitch `screenId` (Mobile / Desktop) | Key Stitch v1.1.1 Visual Structure |
|---|---|---|
| `/` (**Início**) | `node_6564414222908771536` / `node_2044735657552820642` | Segmented tabs (`visão geral` / `matérias`, inline no header desktop) → charcoal status pill → asymmetric 5/7 bento rows (`cr atual` + `progresso do curso`, `cr projetado` + `sua semana` 6-bar pill chart) → Forest Green `bg-navy` focus card (`onde focar agora` + aulas de hoje + `faltei o dia todo`) → `bg-offwhite` subject rows |
| `/grade` (**Grade & Agenda**) | `node_18366775141994166877`, `node_7798989002128283003` / `node_14761099712320367873` | Segmented tabs (`grade semanal` / `agenda` no mobile; pill resumo inline no header desktop com grade + agenda lado a lado) → Forest Green `hoje` card + 2-column bento day pairs (`terça/quarta`, `quinta/sexta`, `sábado`); `agenda` tab with Forest Green `próxima avaliação` hero + chronological bento deliverable cards (no monthly calendar) |
| `/curso` (**Curso**) | `node_12160803658241069174`, `node_17092382128439987600`, `node_4760148582010164869` / `node_14733388700325074901`, `node_1944676457961024766` | Segmented tabs (`grade curricular` / `horas complementares`) + AI import (`bg-navy`) & export (`bg-charcoal`) pills inline no header desktop → filter pills → **Master-Detail** no desktop (lista de períodos colapsáveis à esquerda + painel lateral fixo de `integralização` e detalhes do **Item da Matriz** selecionado à direita) → bento complementary hours panel (no validation status) |
| `/curso/importar` (**Importar Matriz**) | `node_5213160874126277334` | Back header + 2-step AI import wizard (`01 gere o json da grade` → `02 cole o json gerado` + pré-visualização unificada com metadados do `Curso`) |
| `/historico` (**Histórico & CR**) | `node_9116383391341831693`, `node_15041622576927857007` / `node_10250141079694466892`, `node_8913983203992230475` | 6/6 `bg-offwhite` CR & hours cards → `bg-offwhite` CR evolution chart (dedicated 0-period empty, 1-period single-column, and 2+-period views) → `bg-navy` active semester (with inline edit + `fechar semestre`) + `+ lançar histórico rápido` → archived semester accordions → `integralização` breakdown (obrigatórias/optativas/complementares derived from Matrix) |
| `/ajustes` (**Ajustes**) | `node_17058272748137294516` / `node_18277225110766996453` | Header com `+` e fechar `X` lado a lado + Clean Stitch layout: `meu curso` (preserving editable `nota mínima na VS`), `aparência & dados` (`claro \| escuro` theme toggle, export/import backup JSON, discreet reset action), `novidades` |
| `/materias/[id]` (**Detalhe**) | `node_1380626146878010702` | **Topo aberto no canvas** (barra superior com `←`, status centralizado como `zona de VS` e botão editar; ícone + título + metadados direto no canvas) → grid 2 colunas com cards bento `média atual` (`bg-offwhite`) e `faltas` (`bg-charcoal`) → faixa Forest Green `registrar falta` → seções de avaliações, faltas e tarefas/info |
| `/materias/nova`, `/materias/[id]/editar` | `node_2364493854419063352` | Back header + Matrix Picker + `bg-offwhite` / `bg-charcoal` form sections |
| `/semestres/fechar` | `node_2154915924550470855` | **Tela única** (cabeçalho `fechar semestre` com botão fechar `X`, faixa superior de métricas `novo cr estimado` + `carga integralizada`, card `conferência final` com as **Matérias** e badges de situação, banner opcional de matrícula de planejadas e CTA inferior `arquivar <atual> e iniciar <próximo>`) |
| Onboarding | `node_18103398847219567133`, `node_3213991270660902138`, `node_13057165963271539432` | 3-step dark-native / white-mode flow: Step 1 (course/semester/absence limit + discreet backup/demo links) → Step 2 (AI import or manual + approval rules) → Step 3 (conditional period-grouped subject confirmation + optional prior-period completion) |

---

## 4. Visual Verification Workflow

1. **Render Stitch references once into `.stitch-ref/` (gitignored):** During exploration (or before editing a screen), download each target Stitch screen's HTML via `stitch.download_file` and render it to PNG using headless Chromium:
   ```bash
   pnpm screenshot -- --render-html .stitch-ref/<screen>.html .stitch-ref/<screen>.png --width 390
   # Desktop screen:
   pnpm screenshot -- --render-html .stitch-ref/<screen>-desktop.html .stitch-ref/<screen>-desktop.png --width 1280 --height 900
   ```
   Open the generated `.stitch-ref/*.png` with `read_file` and list every structural difference (card hierarchy, grid proportions, typography & icon scale, section order, density) against the current view before editing.
2. **Capture and inspect the built app:** After implementing, run `pnpm build && pnpm screenshot` (or `pnpm screenshot -- --only <group>` during fast per-ticket iteration; run `--help` to list groups; set `NEXT_DIST_DIR=.next-screenshot` on both commands to isolate from a running `next dev`) to generate Dark Mode and White Mode screenshots (mobile + desktop + secondary tabs) in `.screenshots/`. Ports are selected dynamically unless `SCREENSHOT_PORT`/`SCREENSHOT_CDP_PORT` are set, so parallel worktrees can run captures concurrently.
3. **Side-by-side visual sign-off:** Open the relevant `.screenshots/*.png` and `.stitch-ref/*.png` with `read_file` and verify layout structure, hierarchy, icon scale, contrast, and White Mode parity before completing the ticket or marking a PR ready. Run the full unfiltered `pnpm screenshot` before marking a PR ready.
