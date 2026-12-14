# Semestra

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=0A291E)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/App-semestra.danilomoura.me-0A291E)](https://semestra.danilomoura.me)
[![License: MIT](https://img.shields.io/badge/License-MIT-0A291E)](LICENSE)

**English** | [Português (BR)](README.pt-BR.md)

Semestra is a local-first, mobile-first academic planner for university students, available at [semestra.danilomoura.me](https://semestra.danilomoura.me). Track grades, weighted averages, hour-based attendance limits, weekly schedules, and cumulative GPA (CR) across your entire degree — with no accounts, no backend, and no cloud lock-in.

Built as an installable Progressive Web App (PWA), Semestra works completely offline. All academic records stay in your browser's IndexedDB and can be exported or restored anytime as a single JSON backup.

<br />

<p align="center">
  <img src="assets/dashboard.png" width="32%" alt="Semestra Dashboard in Forest Green bento layout showing current and projected CR, course progress, weekly load, focus card, and active subjects" />
  <img src="assets/agenda.png" width="32%" alt="Semestra Bento Weekly Schedule and Chronological Agenda showing today's classes, weekday bento cards, and upcoming exams, assignments, and tasks" />
  <img src="assets/historico.png" width="32%" alt="Semestra Academic History showing cumulative CR evolution chart, degree completion breakdown, active semester controls, and archived semesters" />
</p>

<br />

## Table of Contents

- [Features](#features)
- [Use & Install](#use--install)
- [Architecture & Privacy](#architecture--privacy)
- [Local Development](#local-development)
- [Documentation & Releases](#documentation--releases)
- [License](#license)

## Features

### 3-Step Onboarding & AI Curriculum Import

Start in minutes with a guided 3-step setup: configure your course, active semester, and absence limit; import your **Curriculum Matrix** via your favorite AI chatbot (BYO-chatbot prompt + validated JSON preview) or add subjects later; and select your current semester's subjects grouped by period — with an option to mark earlier periods as already completed, plus quick shortcuts for **Demo Mode** and JSON backup restore.

### Dashboard, GPA (CR) & Native White Mode

Monitor completed course hours, **Current CR** (0–10 scale), **Projected CR** (combining completed subjects with in-progress averages), weekly class load, and automatic academic risk alerts in the **Nocturne Bento & Forest Green** dark theme or the native **White Mode** (`claro | escuro` switcher in Settings).

### Today's Classes & Quick Attendance Logging

View scheduled class blocks for the day in the focus card and log an individual absence (`+ Falta`) or a full-day absence (`Faltei o dia todo`) in one tap.

### Subject Management

- **Assessments & Assignments**: Simple or weighted averages, with assignments that add points to a main exam or act as independent grade components.
- **VR & VS Rules**: Configurable support for makeup exams (**VR — Verificação de Reposição**) and supplementary finals (**VS — Verificação Suplementar**) aligned with your institution's grading thresholds.
- **Hour-Based Attendance Limits**: Track absences in hours against each subject's percentage cap (default 25%), automatically updating subject status when exceeded.
- **Per-Subject Tasks**: Lightweight checklists with optional due dates linked to each subject, decoupled from CR calculations.

### Bento Weekly Schedule & Chronological Agenda

Switch between a bento **Weekly Schedule** (Forest Green today card paired with compact 2-column weekday cards from Monday to Saturday) and a chronological **Agenda** led by the Next Exam hero card followed by upcoming exams, assignments, and tasks — shown side by side on desktop.

### Curriculum Matrix & Complementary Hours

Manage your full degree **Curriculum Matrix** (`Curso`) with AI JSON import/export, period progress, prerequisite unlock tracking, and a dedicated bento panel for **Complementary Hours** toward your degree goal.

### Academic History, Degree Completion & Semester Closing

Track semester-by-semester CR evolution, inspect degree completion across mandatory, elective, and complementary hours, edit the active semester inline, close and archive completed semesters through a guided workflow, or backfill past semesters directly into your academic record.

## Use & Install

Open [semestra.danilomoura.me](https://semestra.danilomoura.me) in any modern browser. A built-in **Demo Mode** lets you explore the application with sample data before entering your own records.

To install Semestra as an offline-ready PWA:

- **Android (Chrome / Edge)**: Open [semestra.danilomoura.me](https://semestra.danilomoura.me), open the browser menu, and select **Install app** or **Add to Home screen**.
- **iOS (Safari)**: Open [semestra.danilomoura.me](https://semestra.danilomoura.me), tap **Share**, and select **Add to Home Screen**.
- **Desktop (Chrome / Edge / Brave)**: Click the install icon in the address bar.

## Architecture & Privacy

### Local-First Data Ownership

Semestra has no remote database, no authentication layer, and no telemetry. All data is persisted locally in IndexedDB, served offline via a Service Worker (`public/sw.js`), and remains portable through one-click JSON backup export and import.

### Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Persistence | Browser IndexedDB + JSON backup/restore |
| Testing | Vitest, Testing Library, `fake-indexeddb` |

### Codebase Overview

- `src/domain/` — Pure domain logic and invariants (CR, projected CR, VR/VS grading rules, hour-based attendance limits)
- `src/storage/` — IndexedDB persistence layer and JSON backup export/import
- `src/context/` — Client-side application state management
- `src/components/` & `src/app/` — Next.js App Router views and UI components

## Local Development

### Prerequisites

- Node.js 22+
- pnpm 12+

### Setup

```sh
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification

The CI pipeline validates every pull request with the following checks:

```sh
pnpm lint       # ESLint
pnpm typecheck  # TypeScript (tsc --noEmit)
pnpm test       # Vitest unit and integration tests
pnpm build      # Production build
```

## Documentation & Releases

Bug reports, feature proposals, and pull requests are welcome. Before contributing, review the project documentation:

- [GLOSSARY.md](GLOSSARY.md) — Canonical academic domain vocabulary
- [Architecture Decision Records](docs/adr/) — Recorded technical and product architecture decisions
- [Design System](docs/design-system.md) — Visual conventions and layout reference
- [Coding Standards](CODING_STANDARDS.md) — Domain invariants and testing conventions
- [CHANGELOG.md](CHANGELOG.md) — Version history

Releases are published automatically on [GitHub Releases](https://github.com/DaniDMoura/semestra/releases) and can also be viewed inside the app under **Ajustes → Ver novidades**.

## License

[MIT](LICENSE)
