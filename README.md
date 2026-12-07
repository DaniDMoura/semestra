<br />
<img src="public/icons/icon.svg" alt="Semestra" width="72" />

### Semestra — A 100% local-first university academic planner.

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=071732)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/App-Open%20Semestra-071732)](https://semestra-alpha.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-071732)](LICENSE)

**English** | [Português (BR)](README.pt-BR.md)

Semestra is a mobile-first academic planner built for university students who want full control over their degree — without accounts, subscriptions, or cloud lock-in.

All of your academic data lives directly on your device in your browser. You can export or restore everything anytime as a single JSON backup.

Semestra works completely offline as an installable Progressive Web App (PWA). Your grades, attendance limits, and schedule stay private on your device.

[Open Semestra](https://semestra-alpha.vercel.app)

<br />

<table>
  <tr>
    <td align="center" valign="top">
      <img src="assets/dashboard.png" alt="Semestra Dashboard showing course progress, current and projected CR, today's classes, and active subjects" width="250" /><br />
      <strong>Dashboard</strong><br />
      <sub>Course progress, CR and Projected CR, today's classes, and active subjects</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/agenda.png" alt="Semestra Schedule and Agenda showing interactive monthly calendar and weekly upcoming items" width="250" /><br />
      <strong>Schedule &amp; Agenda</strong><br />
      <sub>Interactive monthly calendar and chronological list of classes, exams, assignments, and tasks</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/history.png" alt="Semestra Academic History and CR showing cumulative CR, semester evolution chart, and archived semesters" width="250" /><br />
      <strong>History &amp; CR</strong><br />
      <sub>Cumulative CR evolution, guided semester closing, and archived semesters</sub>
    </td>
  </tr>
</table>

<br />

## Table of Contents

- [Use & Install](#use--install)
- [Features](#features)
- [Releases & Changelog](#releases--changelog)
- [Contribute & Local Development](#contribute--local-development)
- [License](#license)

## Use & Install

Semestra runs directly in your browser at [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app) with a built-in **Demo Mode** so you can explore the app immediately.

To install it on your phone or computer like a native app (offline-ready):

- **Android (Chrome / Edge)**: Open [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app), tap the browser menu, and choose **Install app** or **Add to Home screen**.
- **iOS (Safari)**: Open [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app), tap **Share**, and select **Add to Home Screen**.
- **Desktop (Chrome / Edge / Brave)**: Click the install icon in the address bar.

## Features

### Dashboard & GPA (CR) Tracking

Track completed course hours, **Current CR** (GPA on a 0–10 scale), **Projected CR** combining completed subjects with in-progress averages, active semester progress, and automatic academic risk alerts.

### Today's Classes & Quick Attendance Logging

View today's scheduled class blocks at a glance and log an individual absence (`+ Falta`) or a full-day absence (`Faltei o dia todo`) in one tap.

### Complete Subject Management

- **Assessments & Assignments**: Simple or weighted averages, with assignments that add points to a main exam or act as independent grade components.
- **VR & VS Rules**: Configurable support for makeup exams (**VR — Verificação de Reposição**) and supplementary finals (**VS — Verificação Suplementar**) tailored to your university's grading thresholds.
- **Hour-Based Attendance Limits**: Track absences in hours against each subject's percentage limit (default 25%), automatically updating subject status when exceeded.
- **Per-Subject Tasks**: Lightweight checklists with optional due dates linked to each subject.

### Weekly Schedule & Interactive Agenda

Switch between a recurring Monday–Saturday class grid and an interactive monthly calendar with a chronological agenda unifying classes, exams, assignments, and tasks.

### Academic History & Semester Closing

Follow your semester-by-semester CR evolution chart, close and archive finished semesters via a guided flow, or quickly backfill past semesters.

### Local-First & Portable

Zero accounts, zero backend, full offline support, and one-click JSON backup export and import to migrate between devices anytime.

## Releases & Changelog

New versions are published automatically on [GitHub Releases](https://github.com/DaniDMoura/semestra/releases) and documented in [CHANGELOG.md](CHANGELOG.md). Inside Semestra, you can also view what changed in each release under **Ajustes → Ver novidades**.

## Contribute & Local Development

Bug reports, feature requests, and pull requests are welcome. If you want to run Semestra locally:

```sh
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For contributors, see the project documentation:

- [GLOSSARY.md](GLOSSARY.md) — Canonical academic domain vocabulary
- [ADR 0001](docs/adr/0001-local-first-indexeddb-storage.md) — Local-first storage decision
- [Design System](docs/design-system.md) — Visual conventions and layout reference
- [Coding Standards](CODING_STANDARDS.md) — Domain invariants and testing conventions

## License

[MIT](LICENSE)
