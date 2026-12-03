<div align="center">
  <img src="public/icons/icon.svg" alt="Ícone do Semestra" width="72" height="72" />
  <h1>Semestra</h1>
  <p>
    <strong>Planejador acadêmico universitário 100% local-first (PWA)</strong><br />
    Acompanhe o progresso do Curso, CR, Faltas, Avaliações, Grade Semanal e Agenda — totalmente offline.
  </p>
  <p>
    <a href="README.md">English</a> · <strong>Português (Brasil)</strong>
  </p>
  <p>
    <a href="https://semestra-alpha.vercel.app"><strong>🚀 Demo ao vivo — semestra.vercel.app</strong></a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Next.js-15-071732?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-071732?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-071732?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3.4" />
    <img src="https://img.shields.io/badge/PWA-Local--First-071732?style=flat-square" alt="PWA Local-First" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-071732?style=flat-square" alt="Licença MIT" /></a>
  </p>
</div>

---

## Prévia

<table align="center">
  <tr>
    <td align="center" valign="top">
      <img src="assets/dashboard.png" alt="Tela Início do Semestra mostrando progresso do Curso, CR Atual, CR Projetado, Aulas de Hoje e Minhas Matérias" width="250" /><br />
      <strong>Início</strong><br />
      <sub>Progresso do Curso, CR Atual e CR Projetado, Aulas de Hoje e Matérias ativas</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/agenda.png" alt="Tela Grade e Agenda do Semestra com calendário mensal interativo e lista cronológica da semana" width="250" /><br />
      <strong>Grade &amp; Agenda</strong><br />
      <sub>Calendário mensal interativo e lista cronológica de Encontros, Avaliações, Trabalhos e Tarefas</sub>
    </td>
    <td align="center" valign="top">
      <img src="assets/history.png" alt="Tela Histórico e CR do Semestra com CR geral acumulado, evolução por Semestre e Semestres anteriores" width="250" /><br />
      <strong>Histórico &amp; CR</strong><br />
      <sub>Evolução do CR por Semestre, fechamento de Semestre e histórico arquivado</sub>
    </td>
  </tr>
</table>

---

## Sobre o Projeto

O **Semestra** é um planejador acadêmico *mobile-first* feito para estudantes universitários acompanharem toda a trajetória do **Curso** sem precisar de cadastro, servidor remoto ou conexão constante com a internet.

Todos os dados ficam armazenados localmente no navegador via **IndexedDB**, funcionam offline como **PWA** instalável e podem ser exportados ou restaurados a qualquer momento via **backup em JSON**. As regras acadêmicas — médias de aprovação, limite percentual de **Faltas**, **VR** e **VS** — são configuráveis para se adaptar a diferentes modelos universitários.

---

## Funcionalidades

- **Painel Inicial (Início)**: Acompanhe a carga horária concluída do **Curso**, **CR** atual, **CR Projetado** (combinando **Matérias** concluídas com médias parciais do **Semestre** ativo), progresso do **Semestre** e alertas automáticos.
- **Aulas de Hoje e Registro Rápido de Faltas**: Veja os **Encontros** do dia e registre uma **Falta** individual (`+ Falta`) ou em todos os **Encontros** do dia (`Faltei o dia todo`) com um toque.
- **Gestão Completa de Matérias**:
  - **Avaliações e Trabalhos**: Cálculo de média simples ou ponderada, com **Trabalhos** que somam pontos em uma **Avaliação** principal ou atuam como componentes independentes.
  - **VR e VS**: Suporte integrado para **VR (Verificação de Reposição)**, substituindo uma **Avaliação** principal perdida, e **VS (Verificação Suplementar)** para a faixa de nota configurada no **Curso**.
  - **Controle de Faltas em Horas**: Acompanhamento em horas contra o limite percentual da carga horária da **Matéria** (padrão 25%), atualizando automaticamente a **Situação da Matéria** caso o limite seja ultrapassado.
  - **Tarefas por Matéria**: Checklist vinculado à **Matéria** com data opcional e controle de conclusão, sem interferir no **CR**.
- **Grade Semanal & Agenda**: Alterne entre a **Grade Semanal** recorrente (segunda a sábado) e a **Agenda** com calendário mensal interativo e lista cronológica reunindo **Encontros**, **Avaliações**, **Trabalhos** e **Tarefas**.
- **Histórico & Fechamento de Semestre**: Visualize o **CR** acumulado, gráfico de evolução semestre a semestre, fluxo guiado para fechar o **Semestre** ativo e iniciar um novo, além do lançamento rápido de histórico anterior.
- **100% Local-First, PWA e Backup JSON**: Zero backend, funcionamento offline com Service Worker, exportação/importação de backup em JSON para migração entre dispositivos e **Modo Demo** para explorar o app imediatamente.

---

## Tecnologias

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router) e [React 19](https://react.dev/)
- **Linguagem**: [TypeScript 5.8](https://www.typescriptlang.org/)
- **Estilização**: [Tailwind CSS 3.4](https://tailwindcss.com/)
- **Armazenamento & Offline**: IndexedDB no navegador + Web App Manifest & Service Worker (PWA)
- **Testes**: [Vitest](https://vitest.dev/), [Testing Library](https://testing-library.com/) e `fake-indexeddb`
- **Gerenciador de Pacotes**: [pnpm](https://pnpm.io/)

---

## Arquitetura & Documentação

O Semestra adota uma arquitetura **100% local-first**: as regras de domínio são puras e isoladas da interface React, os dados persistem localmente no navegador via **IndexedDB**, um **Service Worker** garante o uso offline como PWA e a exportação/importação de **backup em JSON** permite portabilidade entre dispositivos:

```text
src/
├── app/         # Rotas do Next.js App Router, layout e manifest PWA
├── components/  # Telas, formulários, fluxos guiados e testes de interface
├── context/     # Provider React que conecta a UI ao repositório local
├── domain/      # Regras puras de domínio (CR, notas, faltas, alertas, agenda e backup)
└── storage/     # Adaptador IndexedDB, repositório de dados e seed do Modo Demo
```

Documentação de referência no repositório:

- **[GLOSSARY.md](GLOSSARY.md)** — Vocabulário canônico do domínio (`Curso`, `Semestre`, `Matéria`, `Situação da Matéria`, `Encontro`, `Falta`, `Avaliação`, `Trabalho`, `VR`, `VS`, `CR`, `CR Projetado`, `Grade Semanal`, `Agenda`, `Tarefa`).
- **[ADR 0001 — Armazenamento 100% local-first com IndexedDB](docs/adr/0001-local-first-indexeddb-storage.md)** — Contexto e alternativas consideradas para a escolha de IndexedDB + backup JSON.
- **[Design System](docs/design-system.md)** — Identidade visual, tipografia, paleta e diretrizes de interface.
- **[Coding Standards](CODING_STANDARDS.md)** — Convenções de domínio, decomposição de componentes e testes assíncronos.

---

## Como Rodar Localmente

### Pré-requisitos

- **Node.js** 20+
- **pnpm** 9+

### Instalação e Execução

```bash
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.

### Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `pnpm dev` | Inicia o servidor de desenvolvimento Next.js |
| `pnpm build` | Gera o build de produção |
| `pnpm start` | Executa o build de produção localmente |
| `pnpm test` | Executa toda a suíte de testes no Vitest |
| `pnpm test:watch` | Executa o Vitest em modo interativo |
| `pnpm lint` | Executa a verificação do ESLint |
| `pnpm typecheck` | Executa a checagem de tipos TypeScript (`tsc --noEmit`) |

---

## Licença

Este projeto está licenciado sob a **Licença MIT** — veja o arquivo [LICENSE](LICENSE) para mais detalhes.
