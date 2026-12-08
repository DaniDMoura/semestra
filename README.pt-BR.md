# Semestra

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=071732)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Abrir App](https://img.shields.io/badge/App-semestra.danilomoura.me-071732)](https://semestra.danilomoura.me)
[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-071732)](LICENSE)

[English](README.md) | **Português (BR)**

O Semestra é um planejador acadêmico *local-first* e *mobile-first* para estudantes universitários, disponível em [semestra.danilomoura.me](https://semestra.danilomoura.me). Acompanhe notas, médias ponderadas, limite de faltas em horas, Grade Semanal e evolução do CR ao longo de todo o Curso — sem cadastro, sem backend e sem dependência de nuvem.

Construído como um Progressive Web App (PWA) instalável, o Semestra funciona totalmente offline. Todos os registros acadêmicos permanecem no IndexedDB do navegador e podem ser exportados ou restaurados a qualquer momento em um único arquivo de backup JSON.

<br />

<p align="center">
  <img src="assets/dashboard.png" width="32%" alt="Painel Inicial do Semestra mostrando progresso do Curso, CR atual, CR Projetado, Aulas de Hoje e Matérias ativas" />
  <img src="assets/agenda.png" width="32%" alt="Grade Semanal e Agenda do Semestra com calendário mensal interativo e lista cronológica de Encontros, Avaliações, Trabalhos e Tarefas" />
  <img src="assets/history.png" width="32%" alt="Histórico Acadêmico do Semestra com gráfico de evolução do CR e Semestres arquivados" />
</p>

<br />

## Sumário

- [Funcionalidades](#funcionalidades)
- [Como Usar e Instalar](#como-usar-e-instalar)
- [Arquitetura e Privacidade](#arquitetura-e-privacidade)
- [Desenvolvimento Local](#desenvolvimento-local)
- [Documentação e Releases](#documentação-e-releases)
- [Licença](#licença)

## Funcionalidades

### Painel Inicial e Acompanhamento de CR

Acompanhe a carga horária concluída do Curso, o **CR** atual (escala 0–10), o **CR Projetado** (combinando Matérias concluídas com médias parciais do Semestre ativo), o progresso do Semestre e alertas automáticos de risco acadêmico.

### Aulas de Hoje e Registro Rápido de Faltas

Visualize os Encontros programados para o dia e registre uma Falta individual (`+ Falta`) ou em todos os Encontros do dia (`Faltei o dia todo`) com um toque.

### Gestão de Matérias

- **Avaliações e Trabalhos**: Cálculo de média simples ou ponderada, com Trabalhos que somam pontos em uma Avaliação principal ou atuam como componentes independentes.
- **Regras de VR e VS**: Suporte configurável para **VR (Verificação de Reposição)** e **VS (Verificação Suplementar)** adaptado às regras de aprovação da sua instituição.
- **Controle de Faltas em Horas**: Acompanhamento em horas contra o limite percentual da carga horária da Matéria (padrão 25%), atualizando automaticamente a Situação da Matéria caso o limite seja ultrapassado.
- **Tarefas por Matéria**: Checklists com data opcional vinculados a cada Matéria, sem interferir no cálculo do CR.

### Grade Semanal e Agenda Interativa

Alterne entre a Grade Semanal recorrente (segunda a sábado) e a Agenda com calendário mensal interativo e lista cronológica reunindo Encontros, Avaliações, Trabalhos e Tarefas.

### Histórico Acadêmico e Fechamento de Semestre

Acompanhe o gráfico de evolução do CR semestre a semestre, feche e arquive o Semestre ativo em um fluxo guiado ou registre rapidamente semestres anteriores no histórico.

## Como Usar e Instalar

Acesse [semestra.danilomoura.me](https://semestra.danilomoura.me) em qualquer navegador moderno. O aplicativo inclui um **Modo Demo** integrado para você explorar todas as telas com dados de exemplo antes de cadastrar seu Curso.

Para instalar o Semestra como um PWA com suporte offline:

- **Android (Chrome / Edge)**: Acesse [semestra.danilomoura.me](https://semestra.danilomoura.me), abra o menu do navegador e selecione **Instalar aplicativo** ou **Adicionar à tela inicial**.
- **iOS (Safari)**: Acesse [semestra.danilomoura.me](https://semestra.danilomoura.me), toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.
- **Desktop (Chrome / Edge / Brave)**: Clique no ícone de instalação na barra de endereços.

## Arquitetura e Privacidade

### Dados 100% Locais

O Semestra não possui banco de dados remoto, camada de autenticação nem telemetria. Todos os dados são persistidos localmente em IndexedDB, funcionam offline via Service Worker (`public/sw.js`) e permanecem portáteis por meio de exportação e importação de backup em JSON.

### Stack Técnica

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19 |
| Linguagem | TypeScript |
| Estilização | Tailwind CSS |
| Persistência | IndexedDB no navegador + backup/restauração em JSON |
| Testes | Vitest, Testing Library, `fake-indexeddb` |

### Estrutura do Código

- `src/domain/` — Regras de negócio puras e invariantes de domínio (CR, CR Projetado, regras de VR/VS, limite de faltas em horas)
- `src/storage/` — Camada de persistência em IndexedDB e exportação/importação de backup JSON
- `src/context/` — Gerenciamento de estado da aplicação no cliente
- `src/components/` e `src/app/` — Rotas do Next.js App Router e componentes de interface

## Desenvolvimento Local

### Pré-requisitos

- Node.js 22+
- pnpm 12+

### Configuração

```sh
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.

### Verificação

O pipeline de CI valida todos os pull requests com os seguintes comandos:

```sh
pnpm lint       # ESLint
pnpm typecheck  # TypeScript (tsc --noEmit)
pnpm test       # Testes unitários e de integração com Vitest
pnpm build      # Build de produção
```

## Documentação e Releases

Relatos de bugs, propostas de melhorias e pull requests são bem-vindos. Antes de contribuir, consulte a documentação de referência do projeto:

- [GLOSSARY.md](GLOSSARY.md) — Vocabulário canônico do domínio acadêmico
- [Architecture Decision Records](docs/adr/) — Registros de decisões técnicas e de arquitetura
- [Design System](docs/design-system.md) — Convenções visuais e referência de telas
- [Coding Standards](CODING_STANDARDS.md) — Invariantes de domínio e padrões de teste
- [CHANGELOG.md](CHANGELOG.md) — Histórico de versões

Novas versões são publicadas automaticamente em [GitHub Releases](https://github.com/DaniDMoura/semestra/releases) e também podem ser consultadas dentro do aplicativo em **Ajustes → Ver novidades**.

## Licença

[MIT](LICENSE)
