# Semestra — Design System & Screen Reference

- **Stitch Project:** `Semestra Academic Planner` (`projects/808615340233074606`, theme `semestra — Editorial Academic`)
- **Aesthetic:** Editorial Minimalism — warm off-white paper surfaces, ink-black typography, deep midnight navy (`navy`) hero/anchor containers, hairline `1px` borders (`outline-variant`), flat elevation (no drop shadows, glassmorphism, or `backdrop-blur`), serif display/headlines (`font-display`/`font-headline`) paired with humanist sans (`font-body`/`font-label`) and tabular monospace metrics (`font-metric tabular-nums`).
- **Single sources of truth (do not duplicate values here):**
  - Color, typography, spacing, border-radius, and motion tokens: [`tailwind.config.ts`](../tailwind.config.ts) (`darkMode: 'class'`). Includes the base `light-*`/`dark-*`/`navy*` tokens plus the Stitch v1.1 Nocturne Bento (`bento-*`, `nocturne-*`) and Midnight Blue (`midnight-*`) semantic scales — never hardcode arbitrary `[#HEX]` classes in components.
  - Canonical `Matéria` icons (`ICONES_MATERIA`): [`src/domain/types.ts`](../src/domain/types.ts)
  - Canonical domain vocabulary: [`GLOSSARY.md`](../GLOSSARY.md)

---

## 1. Visual & Formatting Conventions

- **Motion:** Use explicit transition properties (e.g. `transition-colors`, `transition-opacity`) with the durations in `tailwind.config.ts`.
- **Icons:** `Material Symbols Outlined`; active nav icons use `font-variation-settings: 'FILL' 1`.
- **Formatting (pt-BR):**
  - Decimal comma for grades/CR (`7,84`, `6,0`, `+0,18`).
  - Course hours with `h` (`1800h / 3200h`, `Faltam 1400h`).
  - Dates `dd/mm` or `dd/mm/yyyy`.

---

## 2. Navigation Shells & Component Patterns

- **Mobile Shell (`max-w-md mx-auto`):**
  - Sticky top header (`semestra` wordmark, interactive semester pill, university name, formatted date, circular `+` quick-create button).
  - Fixed 4-tab bottom bar (`Início`, `Grade`, `Histórico`, `Ajustes`); active tab uses `text-navy` + filled icon.
  - Task-flow routes (`/materias/nova`, `/materias/[id]/editar`, `/semestres/fechar`) omit the mobile bottom bar and use contextual back/close headers.
- **Desktop Shell (`1280px+`):**
  - Persistent left sidebar (`w-64`) with identity, interactive semester pill, vertical 4-tab nav (`bg-navy text-on-navy` when active), and `+ Nova Matéria` CTA.
  - 12-column responsive content grids (`max-w-5xl`).
- **Component Patterns:**
  - **Badges:** `rounded-full px-gutter-sm py-gutter-xs text-label-sm` mapped to semantic containers (`Em curso` secondary, `Aprovado` success, `Em VS` warning, `Reprovado` error).
  - **Segmented Tabs:** `p-gutter-xs rounded bg-light-surface-container-high border`; active segment `rounded-sm bg-navy text-on-navy`.
  - **Alert Cards ("Onde focar agora"):** `rounded-md border border-l-4` with semantic warning/error border & icon (`warning` / `priority_high`).
  - **Toast:** bottom-centered dark inverse pill with underlined `Desfazer` action.

---

## 3. Screen Inventory

| Route | Mobile Layout | Desktop Layout (12-col) |
|---|---|---|
| `/` (**Início**) | Navy Hero (Curso, CR Atual/Projetado, Semestre) → Aulas de Hoje → Onde focar agora → Próximas Avaliações → Minhas Matérias | Full-width 12-col Hero (5/4/3); 7 cols left (Aulas de Hoje + Minhas Matérias), 5 cols right (Onde focar agora + Próximas Avaliações) |
| `/grade` (**Grade & Agenda**) | 2-segment switcher (`Grade Semanal` / `Agenda`); day sections `Segunda`–`Sábado` with `HOJE` highlight + bottom sheet; monthly calendar + grouped chronological list | 3-col day cards (`Grade Semanal`); monthly calendar + 3-col grouped columns (`Esta semana`, `Próxima semana`, `Depois`) |
| `/historico` (**Histórico & CR**) | Navy CR Hero + SVG evolution chart, Semestre Ativo card (`Fechar Semestre`), `+ Lançar histórico rápido` modal, Semestres Anteriores accordions | 8 cols CR Hero + wide SVG chart, 4 cols Semestre Ativo; 3-col archived semester cards |
| `/ajustes` (**Ajustes**) | Meu Curso + Regras de Aprovação, Aparência (Claro/Escuro/Sistema), Semestre Ativo + Fechar Semestre, Dados & Backup (métricas + Exportar/Importar JSON) | 7 cols left (Meu Curso + Regras); 5 cols right (Aparência, Semestre Ativo, Dados & Backup) |
| `/materias/[id]` (**Detalhe**) | Contextual header + Navy Subject Hero + 3 sub-tabs (`Notas`, `Faltas`, `Tarefas & Info`) | Same structure in desktop workspace container |
| `/materias/nova`, `/materias/[id]/editar` | Task-flow form (nome, 8-icon picker, carga horária, limite faltas, modo de média, múltiplos Encontros, professor/sala/link) | Centered workspace form |
| `/semestres/fechar` | 3-step wizard (Confirmar notas → Impacto no CR → Iniciar próximo semestre) | Centered workspace wizard |
| Onboarding (first visit) | Single-screen card (faculdade, curso, carga horária, semestre atual) + demo data / importar JSON / pular | Centered card without shell chrome |
