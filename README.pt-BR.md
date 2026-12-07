<br />
<img src="public/icons/icon.svg" alt="Semestra" width="72" />

### Semestra — Planejador acadêmico universitário 100% local-first.

[![GitHub Release](https://img.shields.io/github/v/release/DaniDMoura/semestra?color=071732)](https://github.com/DaniDMoura/semestra/releases)
[![CI](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/DaniDMoura/semestra/actions/workflows/ci.yml)
[![Abrir App](https://img.shields.io/badge/App-Abrir%20Semestra-071732)](https://semestra-alpha.vercel.app)
[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-071732)](LICENSE)

[English](README.md) | **Português (BR)**

O Semestra é um planejador acadêmico *mobile-first* feito para estudantes universitários acompanharem toda a trajetória do **Curso** — sem cadastro, sem assinatura e sem depender de nuvem.

Todos os seus dados ficam armazenados diretamente no seu dispositivo, no navegador. Você pode exportar ou restaurar tudo a qualquer momento em um único arquivo de backup JSON.

O Semestra funciona totalmente offline como um Progressive Web App (PWA) instalável. Suas notas, faltas e grade horária permanecem privadas no seu aparelho.

[Abrir o Semestra](https://semestra-alpha.vercel.app)

<br />

<table>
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
      <sub>Evolução do CR por Semestre, fechamento guiado de Semestre e histórico arquivado</sub>
    </td>
  </tr>
</table>

<br />

## Sumário

- [Como Usar e Instalar](#como-usar-e-instalar)
- [Funcionalidades](#funcionalidades)
- [Releases e Histórico de Versões](#releases-e-histórico-de-versões)
- [Contribuir e Desenvolvimento Local](#contribuir-e-desenvolvimento-local)
- [Licença](#licença)

## Como Usar e Instalar

O Semestra roda direto no navegador em [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app) e conta com um **Modo Demo** integrado para você explorar o aplicativo imediatamente.

Para instalar no celular ou computador como um aplicativo nativo (com uso offline):

- **Android (Chrome / Edge)**: Acesse [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app), abra o menu do navegador e selecione **Instalar aplicativo** ou **Adicionar à tela inicial**.
- **iOS (Safari)**: Acesse [semestra-alpha.vercel.app](https://semestra-alpha.vercel.app), toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.
- **Desktop (Chrome / Edge / Brave)**: Clique no ícone de instalação na barra de endereços.

## Funcionalidades

### Painel Inicial e Acompanhamento de CR

Acompanhe a carga horária concluída do **Curso**, **CR** atual, **CR Projetado** (combinando **Matérias** concluídas com médias parciais do **Semestre** ativo), progresso do **Semestre** e alertas automáticos de risco.

### Aulas de Hoje e Registro Rápido de Faltas

Veja os **Encontros** do dia e registre uma **Falta** individual (`+ Falta`) ou em todos os **Encontros** do dia (`Faltei o dia todo`) com um toque.

### Gestão Completa de Matérias

- **Avaliações e Trabalhos**: Cálculo de média simples ou ponderada, com **Trabalhos** que somam pontos em uma **Avaliação** principal ou atuam como componentes independentes.
- **Regras de VR e VS**: Suporte configurável para **VR (Verificação de Reposição)** e **VS (Verificação Suplementar)** adaptado às regras de aprovação da sua faculdade.
- **Controle de Faltas em Horas**: Acompanhamento em horas contra o limite percentual da carga horária da **Matéria** (padrão 25%), atualizando automaticamente a **Situação da Matéria** se o limite for ultrapassado.
- **Tarefas por Matéria**: Checklist vinculado à **Matéria** com data opcional e status de conclusão, sem interferir no **CR**.

### Grade Semanal e Agenda Interativa

Alterne entre a **Grade Semanal** recorrente (segunda a sábado) e a **Agenda** com calendário mensal interativo e lista cronológica reunindo **Encontros**, **Avaliações**, **Trabalhos** e **Tarefas**.

### Histórico Acadêmico e Fechamento de Semestre

Acompanhe o gráfico de evolução do **CR** semestre a semestre, feche e arquive o **Semestre** ativo em um fluxo guiado ou lance rapidamente histórico de semestres anteriores.

### Local-First e Portátil

Sem conta, sem servidor remoto, suporte completo offline e exportação/importação de backup em JSON para migrar entre dispositivos quando quiser.

## Releases e Histórico de Versões

Novas versões são publicadas automaticamente em [GitHub Releases](https://github.com/DaniDMoura/semestra/releases) e registradas em [CHANGELOG.md](CHANGELOG.md). Dentro do Semestra, você também pode conferir o que mudou em cada versão em **Ajustes → Ver novidades**.

## Contribuir e Desenvolvimento Local

Relatos de bugs, sugestões de melhorias e pull requests são bem-vindos. Para rodar o Semestra localmente:

```sh
git clone https://github.com/DaniDMoura/semestra.git
cd semestra
pnpm install
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000) no navegador.

Para quem contribui com o projeto, consulte a documentação de referência:

- [GLOSSARY.md](GLOSSARY.md) — Vocabulário canônico do domínio acadêmico
- [ADR 0001](docs/adr/0001-local-first-indexeddb-storage.md) — Decisão de armazenamento local-first
- [Design System](docs/design-system.md) — Convenções visuais e referência de telas
- [Coding Standards](CODING_STANDARDS.md) — Invariantes de domínio e padrões de teste

## Licença

[MIT](LICENSE)
