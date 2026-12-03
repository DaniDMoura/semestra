<div align="center">
  <img src="public/icons/icon.svg" alt="Semestra icon" width="72" height="72" />
  <h1>Semestra</h1>
  <p>
    <strong>A 100% local-first university academic planner (PWA)</strong><br />
    Track course progress, GPA (CR), attendance limits, assessments, weekly schedule, and agenda — completely offline.
  </p>
  <p>
    <strong>English</strong> · <a href="README.pt-BR.md">Português (Brasil)</a>
  </p>
  <p>
    <a href="https://semestra-alpha.vercel.app"><strong>🚀 Live Demo — semestra-alpha.vercel.app</strong></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Next.js-15-071732?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-071732?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-071732?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3.4" />
    <img src="https://img.shields.io/badge/PWA-Local--First-071732?style=flat-square" alt="PWA Local-First" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-071732?style=flat-square" alt="MIT License" /></a>
  </p>
</div>

---

## Preview

<table align="center">
  <tr>
    <td align="center" valign="top">
      <img src="assets/dashboard.png" alt="Semestra Dashboard showing course progress, current and projected CR, today's classes, and active subjects" width="250" /><br />
      <strong>Dashboard</strong><br />
      <sub>Course progress, CR &amp; Projected CR, Today's Classes, and active Subjects</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/agenda.png" alt="Semestra Schedule and Agenda showing interactive monthly calendar and weekly upcoming items" width="250" /><br />
      <strong>Schedule &amp; Agenda</strong><br />
      <sub>Interactive monthly calendar and chronological list of classes, exams, assignments, and tasks</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/history.png" alt="Semestra Academic History and CR showing cumulative CR, semester evolution chart, and archived semesters" width="250" /><br />
      <strong>History &amp; CR</strong><br />
      <sub>Cumulative CR evolution, semester closing wizard, and archived semesters</sub>
    </td>
  </tr>
</table>

---

## About

**Semestra** is a mobile-first academic planner built for university students who want full control over their degree without accounts, subscriptions, or cloud lock-in.

All academic data lives directly in your browser via **IndexedDB**, works offline as an installable **PWA**, and can be exported or restored anytime as a single **JSON backup**. Its academic rules — approval thresholds, attendance limits, simple or weighted averages, makeup exams (**VR**), and supplementary finals (**VS**) — are fully configurable to fit different university grading systems.

---

## Features

- **Dashboard Overview**: Track total course hours completed, **Current CR** (GPA on a 0–10 scale), **Projected CR** combining completed subjects with in-progress averages, active semester progress, and automatic risk alerts.
- **Today's Classes & Quick Absence Logging**: View today's scheduled class blocks and log an individual absence (`+ Falta`) or a full-day absence (`Faltei o dia todo`) in one tap.
- **Subject Management**:
  - **Assessments & Assignments**: Support for simple or weighted averages, with assignments that either add points to a main exam or count as independent grade components.
  - **VR & VS Rules**: Built-in support for makeup exams (**VR — Verificação de Reposição**) replacing a missed main exam and supplementary finals (**VS — Verificação Suplementar**) for recovery ranges, with configurable thresholds.
  - **Hour-Based Attendance Tracking**: Track absences in hours against each subject's percentage limit (default 25%), automatically recalculating subject status when limits are exceeded.
  - **Per-Subject Tasks**: Lightweight checklists with optional due dates linked to each subject.
- **Weekly Schedule & Interactive Agenda**: Switch between a recurring Monday–Saturday class grid and an interactive monthly calendar + chronological agenda unifying classes, exams, assignments, and tasks.
- **Academic History & Semester Closing**: Follow your semester-by-semester CR evolution chart, archive finished semesters via a guided closing flow, or quickly backfill past semesters.
- **100% Local-First & Portable**: Zero backend, offline PWA support via Service Worker, JSON export/import for backups and device migration, plus a built-in Demo Mode to explore the app right away.

---

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router) & [React 19](https://react.dev/)
- **Language**: [TypeScript 5.8](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS 3.4](https://tailwindcss.com/)
- **Storage & Offline**: Browser IndexedDB + PWA Web App Manifest & Service Worker
- **Testing**: [Vitest](https://vitest.dev/), [Testing Library](https://testing-library.com/), and `fake-indexeddb`
- **Package Manager**: [pnpm](https://pnpm.io/)

---

## Architecture & Documentation

Semestra follows a **100% local-first** architecture: pure domain logic is isolated from React UI, all state persists locally in the browser via **IndexedDB**, a **Service Worker** enables offline PWA usage, and full **JSON backup** export/import handles portability across devices:

```text
src/
├── app/         # Next.js App Router pages, layout, and PWA manifest
├── components/  # UI views, forms, wizards, and component tests
├── context/     # React state provider bridging UI and local repository
├── domain/      # Pure domain models, calculations (CR, grades, absences, alerts, agenda, backup)
└── storage/     # IndexedDB adapter, repository layer, and demo seed
```

Further documentation in this repository (written in Portuguese to match the app's canonical domain language):

- **[GLOSSARY.md](GLOSSARY.md)** — Canonical domain vocabulary (`Curso`, `Semestre`, `Matéria`, `Situação da Matéria`, `Encontro`, `Falta`, `Avaliação`, `Trabalho`, `VR`, `VS`, `CR`, `CR Projetado`, `Grade Semanal`, `Agenda`, `Tarefa`).
- **[ADR 0001 — Local-First IndexedDB Storage](docs/adr/0001-local-first-indexeddb-storage.md)** — Why Semestra uses IndexedDB + JSON backup instead of a remote backend.
- **[Design System](docs/design-system.md)** — Visual language, typography, color tokens, and mobile-first layout guidelines.
- **[Coding Standards](CODING_STANDARDS.md)** — Domain invariants, component decomposition, and async UI testing conventions.

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- **pnpm** 9+

### Installation & Local Development

```bash
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Starts the Next.js development server |
| `pnpm build` | Builds the production bundle |
| `pnpm start` | Serves the production build locally |
| `pnpm test` | Runs the full Vitest unit & integration test suite |
| `pnpm test:watch` | Runs Vitest in watch mode |
| `pnpm lint` | Runs ESLint checks |
| `pnpm typecheck` | Runs TypeScript type checking (`tsc --noEmit`) |

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
