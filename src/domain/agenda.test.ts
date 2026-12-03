import { describe, it, expect } from 'vitest';
import { criarEstadoDemonstracao } from '@/storage/demo-seed';
import {
  agruparItensAgenda,
  construirCalendarioMensal,
  construirGradeSemanal,
  construirItensAgenda,
  obterProximasAvaliacoes,
} from './agenda';

describe('agenda — Grade Semanal, Próximas Avaliações e Calendário Mensal', () => {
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

  it('constrói o calendário mensal com marcadores de Encontros, Avaliações, Trabalhos e Tarefas', () => {
    const demo = criarEstadoDemonstracao();
    const semAtivo = demo.semestres.find((s) => s.ativo)!;
    const hoje = new Date(2026, 11, 2, 9, 0);

    // Dezembro de 2026 (mes = 11)
    const calendario = construirCalendarioMensal(2026, 11, demo.materias, semAtivo, hoje);

    expect(calendario.length % 7).toBe(0);
    expect(calendario.length).toBeGreaterThanOrEqual(35);

    // 2026-12-02 (Quarta, HOJE): tem 2 encontros (ED2 + Redes)
    const dia02 = calendario.find((c) => c.dataISO === '2026-12-02')!;
    expect(dia02.ehHoje).toBe(true);
    expect(dia02.pertenceAoMes).toBe(true);
    expect(dia02.temEncontro).toBe(true);
    expect(dia02.encontrosDoDia).toHaveLength(2);

    // 2026-12-04 (Sexta): tem Trabalho Modelagem ER & SQL
    const dia04 = calendario.find((c) => c.dataISO === '2026-12-04')!;
    expect(dia04.temTrabalho).toBe(true);
    expect(dia04.temEncontro).toBe(false);

    // 2026-12-06 (Domingo): tem Tarefa Lista de árvores balanceadas
    const dia06 = calendario.find((c) => c.dataISO === '2026-12-06')!;
    expect(dia06.temTarefa).toBe(true);
    expect(dia06.temEncontro).toBe(false);

    // 2026-12-08 (Terça): tem Encontro (BD) e Avaliação (P2 ED2)
    const dia08 = calendario.find((c) => c.dataISO === '2026-12-08')!;
    expect(dia08.temEncontro).toBe(true);
    expect(dia08.temAvaliacao).toBe(true);

    // 2026-12-23 (após dataFim 2026-12-18): não deve marcar Encontro recorrente fora do semestre
    const dia23 = calendario.find((c) => c.dataISO === '2026-12-23')!;
    expect(dia23.temEncontro).toBe(false);
  });
});
