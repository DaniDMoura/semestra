# Semestra

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=071732)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/App-semestra.danilomoura.me-071732)](https://semestra.danilomoura.me)
[![License: MIT](https://img.shields.io/badge/License-MIT-071732)](LICENSE)

**English** | [Português (BR)](README.pt-BR.md)

Semestra is a local-first, mobile-first academic planner for university students, available at [semestra.danilomoura.me](https://semestra.danilomoura.me). Track grades, weighted averages, hour-based attendance limits, weekly schedules, and cumulative GPA (CR) across your entire degree — with no accounts, no backend, and no cloud lock-in.

Built as an installable Progressive Web App (PWA), Semestra works completely offline. All academic records stay in your browser's IndexedDB and can be exported or restored anytime as a single JSON backup.

<br />

<p align="center">
  <img src="assets/dashboard.png" width="32%" alt="Semestra Dashboard showing course progress, current and projected CR, today's classes, and active subjects" />
  <img src="assets/agenda.png" width="32%" alt="Semestra Weekly Schedule and Agenda showing monthly calendar and upcoming classes, exams, assignments, and tasks" />
  <img src="assets/history.png" width="32%" alt="Semestra Academic History showing cumulative CR evolution chart and archived semesters" />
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

### Dashboard & GPA (CR) Tracking

Monitor completed course hours, **Current CR** (0–10 scale), **Projected CR** (combining completed subjects with in-progress averages), active semester progress, and automatic academic risk alerts.

### Today's Classes & Quick Attendance Logging

View scheduled class blocks for the day and log an individual absence (`+ Falta`) or a full-day absence (`Faltei o dia todo`) in one tap.

### Subject Management

- **Assessments & Assignments**: Simple or weighted averages, with assignments that add points to a main exam or act as independent grade components.
- **VR & VS Rules**: Configurable support for makeup exams (**VR — Verificação de Reposição**) and supplementary finals (**VS — Verificação Suplementar**) aligned with your institution's grading thresholds.
- **Hour-Based Attendance Limits**: Track absences in hours against each subject's percentage cap (default 25%), automatically updating subject status when exceeded.
- **Per-Subject Tasks**: Lightweight checklists with optional due dates linked to each subject, decoupled from CR calculations.

### Weekly Schedule & Interactive Agenda

Switch between a recurring Monday–Saturday class grid and an interactive monthly calendar with a chronological agenda unifying classes, exams, assignments, and tasks.

### Academic History & Semester Closing

Track semester-by-semester CR evolution, close and archive completed semesters through a guided workflow, or backfill past semesters directly into your academic record.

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
