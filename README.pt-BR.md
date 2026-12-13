# Semestra

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=0A291E)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Abrir App](https://img.shields.io/badge/App-semestra.danilomoura.me-0A291E)](https://semestra.danilomoura.me)
[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-0A291E)](LICENSE)

[English](README.md) | **Português (BR)**

O Semestra é um planejador acadêmico *local-first* e *mobile-first* para estudantes universitários, disponível em [semestra.danilomoura.me](https://semestra.danilomoura.me). Acompanhe notas, médias ponderadas, limite de faltas em horas, Grade Semanal e evolução do CR ao longo de todo o Curso — sem cadastro, sem backend e sem dependência de nuvem.

Construído como um Progressive Web App (PWA) instalável, o Semestra funciona totalmente offline. Todos os registros acadêmicos permanecem no IndexedDB do navegador e podem ser exportados ou restaurados a qualquer momento em um único arquivo de backup JSON.

<br />

<p align="center">
  <img src="assets/dashboard.png" width="32%" alt="Painel Inicial do Semestra em layout bento Forest Green mostrando CR atual, CR Projetado, progresso do Curso, carga da semana, foco do dia e Matérias ativas" />
  <img src="assets/agenda.png" width="32%" alt="Grade Semanal e Agenda bento do Semestra mostrando aulas de hoje, cards dos dias da semana e lista cronológica de Avaliações, Trabalhos e Tarefas" />
  <img src="assets/historico.png" width="32%" alt="Histórico & CR do Semestra com gráfico de evolução do CR, integralização do Curso, edição do Semestre ativo e Semestres arquivados" />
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

### Onboarding em 3 Etapas e Importação com IA

Configure seu ambiente em minutos com um fluxo guiado de 3 etapas: informe faculdade, Curso, Semestre atual e limite de faltas; importe sua **Matriz Curricular** usando seu chatbot de IA favorito (prompt pronto + pré-visualização validada em JSON) ou adicione Matérias depois; e selecione as Matérias do Semestre atual agrupadas por Período — com opção de marcar períodos anteriores como concluídos, além de atalhos para o **Modo Demo** e restauração de backup JSON.

### Painel Inicial, CR e White Mode Nativo

Acompanhe a carga horária concluída do Curso, o **CR** atual (escala 0–10), o **CR Projetado** (combinando Matérias concluídas com médias parciais do Semestre ativo), a carga semanal de aulas e alertas automáticos de risco acadêmico no tema escuro **Nocturne Bento & Forest Green** ou no **White Mode** nativo (seletor `claro | escuro` em Ajustes).

### Aulas de Hoje e Registro Rápido de Faltas

Visualize os Encontros programados para o dia no card de foco e registre uma Falta individual (`+ Falta`) ou em todos os Encontros do dia (`Faltei o dia todo`) com um toque.

### Gestão de Matérias

- **Avaliações e Trabalhos**: Cálculo de média simples ou ponderada, com Trabalhos que somam pontos em uma Avaliação principal ou atuam como componentes independentes.
- **Regras de VR e VS**: Suporte configurável para **VR (Verificação de Reposição)** e **VS (Verificação Suplementar)** adaptado às regras de aprovação da sua instituição.
- **Controle de Faltas em Horas**: Acompanhamento em horas contra o limite percentual da carga horária da Matéria (padrão 25%), atualizando automaticamente a Situação da Matéria caso o limite seja ultrapassado.
- **Tarefas por Matéria**: Checklists com data opcional vinculados a cada Matéria, sem interferir no cálculo do CR.

### Grade Semanal e Agenda Bento

Alterne entre a **Grade Semanal** em layout bento (card Forest Green para as aulas de hoje acompanhado de pares compactos de segunda a sábado) e a **Agenda** cronológica liderada pelo card de próxima avaliação seguido de Avaliações, Trabalhos e Tarefas — exibidas lado a lado no desktop.

### Matriz Curricular e Horas Complementares

Gerencie toda a **Matriz Curricular** do seu Curso na aba `Curso`, com importação/exportação em JSON via IA, acompanhamento de pré-requisitos, progresso por Período e painel bento para registro de **Atividades Complementares** frente à sua meta de horas.

### Histórico & CR, Integralização e Fechamento de Semestre

Acompanhe a evolução do CR semestre a semestre, visualize a integralização por obrigatórias, optativas e complementares, edite o Semestre ativo diretamente no histórico, feche e arquive o Semestre em um fluxo guiado ou lance rapidamente semestres anteriores.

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
