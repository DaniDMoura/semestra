import { describe, it, expect } from 'vitest';
import { criarEstadoDemonstracao } from '@/storage/demo-seed';
import {
  agruparItensAgenda,
  construirAgendaBento,
  construirGradeSemanal,
  construirItensAgenda,
  obterProximasAvaliacoes,
  organizarGradeBento,
} from './agenda';

describe('agenda — Grade Semanal Bento e Agenda Cronológica', () => {
  it('constrói a Grade Semanal de Segunda a Sábado ordenada por horário com destaque para HOJE', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // 2026-12-02 é Quarta-feira (diaSemana = 3)
    const hoje = new Date(2026, 11, 2, 9, 0);

    const grade = construirGradeSemanal(demo.materias, semAtivo.id, hoje);

    expect(grade).toHaveLength(6);
    expect(grade.map((d) => d.diaSemana)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(grade.map((d) => d.nomeDia)).toEqual([
      'Segunda',
      'Terça',
      'Quarta',
      'Quinta',
      'Sexta',
      'Sábado',
    ]);

    // Apenas Quarta é HOJE, com dataISO 2026-12-02
    expect(grade.filter((d) => d.ehHoje).map((d) => d.diaSemana)).toEqual([3]);
    expect(grade[0].dataISO).toBe('2026-11-30'); // Segunda da semana
    expect(grade[2].dataISO).toBe('2026-12-02'); // Quarta (HOJE)
    expect(grade[5].dataISO).toBe('2026-12-05'); // Sábado

    // Quarta tem 2 encontros ordenados: 08:00 (2h) e 14:00 (4h) -> total 6h
    const quarta = grade[2];
    expect(quarta.totalHoras).toBe(6);
    expect(quarta.blocos.map((b) => b.materia.nome)).toEqual([
      'Estruturas de Dados II',
      'Redes de Computadores',
    ]);
    expect(quarta.blocos.map((b) => b.encontro.horarioInicio)).toEqual(['08:00', '14:00']);

    // Sábado sem encontros
    expect(grade[5].blocos).toEqual([]);
    expect(grade[5].totalHoras).toBe(0);
  });

  it('ordena Próximas Avaliações (Avaliações e Trabalhos futuros) cronologicamente', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // Hoje = 2026-12-02:
    // Futuros no demo:
    // - 2026-12-04: Trabalho "Modelagem ER & SQL" (Banco de Dados)
    // - 2026-12-08: Avaliação "P2" (Estruturas de Dados II)
    // - 2026-12-10: Avaliação "P2" (Banco de Dados)
    // Passados (2026-10-05, 2026-10-08, 2026-10-14) não devem aparecer.
    const hoje = new Date(2026, 11, 2, 9, 0);

    const proximas = obterProximasAvaliacoes(demo.materias, semAtivo.id, hoje);

    expect(proximas).toHaveLength(3);
    expect(proximas.map((p) => p.data)).toEqual(['2026-12-04', '2026-12-08', '2026-12-10']);
    expect(proximas[0]).toMatchObject({
      tipo: 'trabalho',
      titulo: 'Modelagem ER & SQL',
      materiaNome: 'Banco de Dados',
    });
    expect(proximas[1]).toMatchObject({
      tipo: 'avaliacao',
      titulo: 'P2',
      materiaNome: 'Estruturas de Dados II',
    });
    expect(proximas[2]).toMatchObject({
      tipo: 'avaliacao',
      titulo: 'P2',
      materiaNome: 'Banco de Dados',
    });
  });

  it('agrupa itens da Agenda em Esta semana, Próxima semana e Depois', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // Adicionar uma tarefa em 2026-12-16 ("Depois") e uma tarefa sem data
    demo.materias[0].tarefas.push(
      {
        id: 'tar_depois',
        titulo: 'Entregar relatório final',
        data: '2026-12-16',
        concluida: false,
      },
      {
        id: 'tar_sem_data',
        titulo: 'Ler capítulos 4 e 5',
        concluida: false,
      },
    );

    // 2026-12-02 (Quarta):
    // Esta semana (até Domingo 2026-12-06):
    //   - 2026-12-04 Trabalho Modelagem ER & SQL
    //   - 2026-12-06 Tarefa Lista de árvores balanceadas
    // Próxima semana (2026-12-07 a 2026-12-13):
    //   - 2026-12-08 P2 Estruturas de Dados II
    //   - 2026-12-09 Tarefa Revisar índices B-Tree
    //   - 2026-12-10 P2 Banco de Dados
    // Depois (>= 2026-12-14 ou sem data):
    //   - 2026-12-16 Tarefa Entregar relatório final
    //   - Sem data: Ler capítulos 4 e 5
    const hoje = new Date(2026, 11, 2, 9, 0);
    const itens = construirItensAgenda(demo.materias, semAtivo.id);
    const grupos = agruparItensAgenda(itens, hoje);

    expect(grupos.estaSemana.map((i) => i.titulo)).toEqual([
      'Modelagem ER & SQL',
      'Lista de árvores balanceadas (AVL e Rubro-Negra)',
    ]);
    expect(grupos.proximaSemana.map((i) => i.titulo)).toEqual([
      'P2',
      'Revisar índices B-Tree e normalização',
      'P2',
    ]);
    expect(grupos.depois.map((i) => i.titulo)).toEqual([
      'Entregar relatório final',
      'Ler capítulos 4 e 5',
    ]);
  });

  it('organiza a Grade Semanal em card hoje + pares bento de 2 colunas + dia solo', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // 2026-11-30 é Segunda-feira (diaSemana = 1)
    const segunda = new Date(2026, 10, 30, 9, 0);
    const gradeSegunda = construirGradeSemanal(demo.materias, semAtivo.id, segunda);
    const bentoSegunda = organizarGradeBento(gradeSegunda);

    expect(bentoSegunda.diaHoje?.diaSemana).toBe(1);
    expect(bentoSegunda.paresDias).toHaveLength(2);
    expect(bentoSegunda.paresDias[0].map((d) => d.diaSemana)).toEqual([2, 3]);
    expect(bentoSegunda.paresDias[1].map((d) => d.diaSemana)).toEqual([4, 5]);
    expect(bentoSegunda.diaSolo?.diaSemana).toBe(6);

    // 2026-12-06 é Domingo (nenhum dia de Seg-Sáb é hoje -> 3 pares de 2 colunas)
    const domingo = new Date(2026, 11, 6, 9, 0);
    const gradeDomingo = construirGradeSemanal(demo.materias, semAtivo.id, domingo);
    const bentoDomingo = organizarGradeBento(gradeDomingo);

    expect(bentoDomingo.diaHoje).toBeNull();
    expect(bentoDomingo.paresDias).toHaveLength(3);
    expect(bentoDomingo.paresDias.map((par) => par.map((d) => d.diaSemana))).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    expect(bentoDomingo.diaSolo).toBeNull();
  });

  it('constrói a Agenda Bento destacando a próxima avaliação e listando demais itens cronologicamente sem Encontros', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // Hoje = 2026-12-02:
    // Futuros no demo:
    // - 2026-12-04: Trabalho "Modelagem ER & SQL" (Banco de Dados)
    // - 2026-12-06: Tarefa "Lista de árvores balanceadas (AVL e Rubro-Negra)"
    // - 2026-12-08: Avaliação "P2" (Estruturas de Dados II) -> destaque "próxima avaliação"
    // - 2026-12-09: Tarefa "Revisar índices B-Tree e normalização"
    // - 2026-12-10: Avaliação "P2" (Banco de Dados)
    const hoje = new Date(2026, 11, 2, 9, 0);

    const agenda = construirAgendaBento(demo.materias, semAtivo.id, hoje);

    expect(agenda.totalEventos).toBe(5);
    expect(agenda.proximaAvaliacao).toMatchObject({
      tipo: 'avaliacao',
      titulo: 'P2',
      materiaNome: 'Estruturas de Dados II',
      data: '2026-12-08',
    });
    expect(agenda.proximosItens.map((i) => ({ tipo: i.tipo, titulo: i.titulo, data: i.data }))).toEqual([
      { tipo: 'trabalho', titulo: 'Modelagem ER & SQL', data: '2026-12-04' },
      {
        tipo: 'tarefa',
        titulo: 'Lista de árvores balanceadas (AVL e Rubro-Negra)',
        data: '2026-12-06',
      },
      { tipo: 'tarefa', titulo: 'Revisar índices B-Tree e normalização', data: '2026-12-09' },
      { tipo: 'avaliacao', titulo: 'P2', data: '2026-12-10' },
    ]);
  });

  it('usa o próximo Trabalho como destaque quando não há Avaliação futura e retorna vazio quando não há eventos', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    // Remove avaliações futuras, deixando apenas o trabalho em 2026-12-04 e tarefas
    for (const mat of demo.materias) {
      mat.avaliacoes = [];
    }
    const hoje = new Date(2026, 11, 2, 9, 0);

    const agendaComTrabalho = construirAgendaBento(demo.materias, semAtivo.id, hoje);
    expect(agendaComTrabalho.proximaAvaliacao).toMatchObject({
      tipo: 'trabalho',
      titulo: 'Modelagem ER & SQL',
      data: '2026-12-04',
    });
    expect(agendaComTrabalho.proximosItens).toHaveLength(2);
    expect(agendaComTrabalho.totalEventos).toBe(3);

    // Sem avaliações, trabalhos ou tarefas futuras (mesmo com encontros na semana)
    for (const mat of demo.materias) {
      mat.trabalhos = [];
      mat.tarefas = [];
    }
    const agendaVazia = construirAgendaBento(demo.materias, semAtivo.id, hoje);
    expect(agendaVazia.proximaAvaliacao).toBeNull();
    expect(agendaVazia.proximosItens).toEqual([]);
    expect(agendaVazia.totalEventos).toBe(0);
  });
});
