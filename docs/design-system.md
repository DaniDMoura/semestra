# Semestra — Design System & Screen Reference

- **Stitch Project:** `Semestra Academic Planner` (`projects/808615340233074606`)
- **Design System:** `semestra — Editorial Academic`
- **Aesthetic:** Editorial Minimalism — warm off-white paper surfaces, ink-black typography, deep midnight navy (`#071732`) hero/anchor containers, hairline `1px` borders (`outline-variant`), flat elevation (no drop shadows, no glassmorphism, no `backdrop-blur`), serif display/headlines paired with humanist sans and tabular monospace metrics.
- **Canonical Vocabulary:** [`GLOSSARY.md`](../GLOSSARY.md)
- **Tailwind Config:** [`tailwind.config.ts`](../tailwind.config.ts) (`darkMode: 'class'`)

---

## 1. Design Tokens

### 1.1 Brand & Subject Accents
| Token | Hex | Usage |
|---|---|---|
| `navy` | `#071732` | Hero cards, primary buttons, active tabs/nav, brand wordmark, icons |
| `on-navy` | `#FFFFFF` | Primary text/icons on `navy` |
| `navy-tint` | `#EDF0FF` | Highlighted info/simulator callout box |
| `navy-muted` | `#394764` | Dividers, progress tracks, chart gridlines inside `navy` cards |
| `subject-terracotta` | `#B45309` | Optional subject dot accent |
| `subject-forest` | `#15803D` | Optional subject dot accent |
| `subject-plum` | `#6D28D9` | Optional subject dot accent |
| `subject-teal` | `#0F766E` | Optional subject dot accent |
| `subject-crimson` | `#B91C1C` | Optional subject dot accent |

### 1.2 Light & Dark Surface / Semantic Tokens
- **Light (`light-*`):** surface `#FBF8FB`, card paper `#FFFFFF`, container low `#F5F3F6`, high `#EAE7EA`, on-surface `#1B1B1E`, on-surface-variant `#45474D`, outline `#75777E`, hairline `#C5C6CE`, success `#006D30` / `#C5FFCA`, warning `#9B4500` / `#FFDBCA`, error `#BA1A1A` / `#FFDAD6`.
- **Dark (`dark-*`):** surface `#131315`, card paper `#0E0E10`, container low `#1B1B1E`, high `#292A2C`, on-surface `#E4E2E4`, on-surface-variant `#C5C6CE`, outline `#8F9098`, hairline `#45474D`, primary `#B8C6EA` / `#071732`, success `#79DB8D` / `#005323`, warning `#FFB68E` / `#763300`, error `#FFB4AB` / `#93000A`.
- Full token definitions live in [`tailwind.config.ts`](../tailwind.config.ts).

### 1.3 Typography & Icons
- `Crimson Pro` (`500, 600, 700, italic 500`) → `font-display`, `font-headline` (`display-lg` 40px, `display-lg-mobile` 30px, `headline-lg` 28px, `headline-md` 22px)
- `Lato` (`400, 700`) → `font-title`, `font-body`, `font-label` (`title-lg` 18px, `title-md` 16px, `body-md` 14px, `body-sm` 12px, `label-lg` 14px, `label-sm` 11px)
- `Spline Sans Mono` (`500, 600`) + `tabular-nums` → `font-metric` (`metric-lg` 24px, `metric-sm` 13px) for grades, CR, hours, dates, and times
- `Material Symbols Outlined` (`FILL 1` on active nav icons); 8 canonical subject icons: `account_tree`, `database`, `functions`, `assignment`, `lan`, `code`, `menu_book`, `science`.

### 1.4 Spacing, Radii & Motion
- **Spacing:** `gutter-xs` 4px, `gutter-sm` 8px, `gutter-md` 12px, `gutter-lg` 16px, `gutter-xl` 24px, `section` 28px, `page-margin` 20px.
- **Radii:** `sm` 4px, `DEFAULT` 8px (buttons, inputs, rows), `md` 12px (cards, hero containers), `lg` 16px, `xl` 24px (bottom sheets `rounded-t-xl`), `full` 9999px (badges, progress bars, icon buttons).
- **Motion:** `state-change` 120ms ease-out, `surface-enter` 220ms cubic-bezier(0.2, 0, 0, 1), `surface-exit` 150ms cubic-bezier(0.3, 0, 1, 1). Avoid `transition-all`.

### 1.5 Voice & Formatting (pt-BR)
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
