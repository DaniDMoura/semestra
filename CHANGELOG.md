# Changelog

## [1.1.0](https://github.com/DaniDMoura/semestra/compare/v1.0.0...v1.1.0) (2026-12-08)


### Features

* **curso,semestres:** add planned subjects workflow and 1-click enrollment ([#23](https://github.com/DaniDMoura/semestra/issues/23)) ([17bdf78](https://github.com/DaniDMoura/semestra/commit/17bdf789b147e1b3203f6694cbb5346917d83804))
* **curso:** add BYO chatbot AI matrix import and shareable matrix export ([#18](https://github.com/DaniDMoura/semestra/issues/18)) ([83e5fd2](https://github.com/DaniDMoura/semestra/commit/83e5fd2782215d914c1051ee14a82c8da0dd595a))
* **curso:** add complementary activities CRUD, goal config, and combined progress ([#19](https://github.com/DaniDMoura/semestra/issues/19)) ([7b5ba53](https://github.com/DaniDMoura/semestra/commit/7b5ba535c52a57955c08e8baef24271fa50b35f9))
* **curso:** add manual Matriz Curricular CRUD and retroactive completion ([#21](https://github.com/DaniDMoura/semestra/issues/21)) ([da92033](https://github.com/DaniDMoura/semestra/commit/da92033c7b09629a952ae7c0eaa88beedc652c29))
* **curso:** add prerequisite engine, auto status derivation, and status filters ([#17](https://github.com/DaniDMoura/semestra/issues/17)) ([0fa1e8b](https://github.com/DaniDMoura/semestra/commit/0fa1e8b11cc35ff8f45f6be904229e99c20183d5))
* **materias:** add matrix item picker and soft override warning ([#22](https://github.com/DaniDMoura/semestra/issues/22)) ([398c294](https://github.com/DaniDMoura/semestra/commit/398c2945cc8ca79b10a44b252bc418ddd12ae51b))
* **nav,curso:** update 4-tab nav with Ajustes gear, MotionConfig, and Curso shell ([#16](https://github.com/DaniDMoura/semestra/issues/16)) ([2eb87d0](https://github.com/DaniDMoura/semestra/commit/2eb87d02ac9162c173d447a9490f5275ad58f04e))
* Semestra v1.1 — Matriz Curricular, Horas Complementares e Redesign Visual ([99cd4c6](https://github.com/DaniDMoura/semestra/commit/99cd4c6bf2ed7321f247e687f2c3cd01bd3ee53a))
* **storage:** migrate domain, IndexedDB, and backups to schemaVersion 2 ([#15](https://github.com/DaniDMoura/semestra/issues/15)) ([e5ec05d](https://github.com/DaniDMoura/semestra/commit/e5ec05dd914a1e414724ce7cb63b3a8a1c20182d))
* **ui:** align Ajustes, Onboarding, Detalhe, Cadastro, and Fechar Semestre with Stitch v1.1 ([19dc6c8](https://github.com/DaniDMoura/semestra/commit/19dc6c89b8645e2918573e95d6dce7c64d8b1353))
* **ui:** align Curso & Importar com IA screens 1:1 with Stitch v1.1 Nocturne Bento ([dff66e7](https://github.com/DaniDMoura/semestra/commit/dff66e7430ff5058a2810b1d97034b4b1782bd38))
* **ui:** align foundation tokens, Mulish/Radio Canada Big fonts, dark default, and Stitch v1.1 AppShell ([3bee994](https://github.com/DaniDMoura/semestra/commit/3bee9942310c6985f2e39d391b196a92463ac8af))
* **ui:** align Grade & Agenda and Histórico & CR screens 1:1 with Stitch v1.1 Nocturne Bento ([4cb9b90](https://github.com/DaniDMoura/semestra/commit/4cb9b9037294491795e0b5a85b73c7e248a2b07e))
* **ui:** align Início (Dashboard) screens 1:1 with Stitch v1.1 Nocturne Bento ([c18cea4](https://github.com/DaniDMoura/semestra/commit/c18cea46800f7b3d005e59e3fefb6bdbbd238a7c))
* **ui:** apply Stitch v1.1 Nocturne Bento redesign and motion to Onboarding and Ajustes ([#25](https://github.com/DaniDMoura/semestra/issues/25)) ([7c530e7](https://github.com/DaniDMoura/semestra/commit/7c530e7fb2832ad6257ba25de41948d7b31b2f5a))
* **ui:** apply Stitch v1.1 redesign and motion.dev to Grade & Agenda and Histórico & CR ([#20](https://github.com/DaniDMoura/semestra/issues/20)) ([dea4b1f](https://github.com/DaniDMoura/semestra/commit/dea4b1f59928af68fec5603677aad2f52cb756d5))
* **ui:** apply Stitch v1.1 redesign and motion.dev to Início dashboard ([#24](https://github.com/DaniDMoura/semestra/issues/24)) ([2fd9799](https://github.com/DaniDMoura/semestra/commit/2fd9799e05206c46818c67bbff93fa07950e3892))
* **ui:** apply Stitch v1.1 redesign and motion.dev to subject detail, subject form, and semester close ([#26](https://github.com/DaniDMoura/semestra/issues/26)) ([24b8bec](https://github.com/DaniDMoura/semestra/commit/24b8bec842ee438d438f45adec8e77b2727374da))


### Bug Fixes

* **ci:** use packageManager pnpm version ([4d00364](https://github.com/DaniDMoura/semestra/commit/4d003649987964a201393f0051799e5730cb38c4))
* **domain,storage:** address spec [#14](https://github.com/DaniDMoura/semestra/issues/14) review findings and extract matriz helpers ([0538dd0](https://github.com/DaniDMoura/semestra/commit/0538dd08703c5849b9d7121f37e97b83363f1865))
* **ui,design-system:** replace avoided glossary terms and register Stitch v1.1 Tailwind tokens ([0d1fda3](https://github.com/DaniDMoura/semestra/commit/0d1fda3ced40d2ffeefdac7dd30edaff7516d011))

## [1.0.0](https://github.com/DaniDMoura/semestra/releases/tag/v1.0.0) (2026-12-07)

### Features

* Academic dashboard with course progress, current CR, projected CR, today's classes, and risk alerts
* Subject management with simple or weighted averages, assignments, VR/VS rules, attendance tracking, and tasks
* Weekly schedule grid and interactive monthly agenda
* Academic history with semester-by-semester CR evolution chart and guided semester closing flow
* 100% local-first IndexedDB storage, offline PWA support, JSON backup export/import, and Demo Mode
