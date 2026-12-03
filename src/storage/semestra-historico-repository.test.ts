import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import { calcularResumoHistorico } from '@/domain/historico';

function criarRepositorioIsolado(dbName: string) {
  const idb = new IDBFactory();
  return createSemestraRepository({ indexedDB: idb, dbName });
}

describe('SemestraRepository — Lançar histórico rápido, editar histórico e Fechar Semestre', () => {
  it('lancarHistoricoRapido cria Semestre arquivado quando não existe, reutiliza quando existe e zera nota para Dispensado/Trancado', async () => {
    const repo = criarRepositorioIsolado('repo-historico-rapido-1');
    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const res1 = await repo.lancarHistoricoRapido({
      nome: 'Cálculo I',
      semestreNome: '2025.2',
      cargaHoraria: 60,
      situacao: 'Aprovado',
      notaFinal: 8.5,
    });

    expect(res1.semestreCriado).toBe(true);
    expect(res1.semestre.nome).toBe('2025.2');
    expect(res1.semestre.arquivado).toBe(true);
    expect(res1.semestre.ativo).toBe(false);
    expect(res1.materia.notaFinal).toBe(8.5);

    const res2 = await repo.lancarHistoricoRapido({
      nome: 'Inglês Técnico',
      semestreNome: ' 2025.2 ',
      cargaHoraria: 60,
      situacao: 'Dispensado',
      notaFinal: 9.0, // deve ser ignorada/anulada
    });

    expect(res2.semestreCriado).toBe(false);
    expect(res2.semestre.id).toBe(res1.semestre.id);
    expect(res2.materia.notaFinal).toBeNull();
    expect(res2.materia.situacao).toBe('Dispensado');

    const estado = await repo.carregarEstado();
    expect(estado.semestres).toHaveLength(2);
    expect(estado.materias).toHaveLength(2);

    const resumo = calcularResumoHistorico(estado.curso, estado.semestres, estado.materias);
    expect(resumo.crGeral).toBeCloseTo(8.5, 4);
    expect(resumo.progressoCurso.horasConcluidas).toBe(120);
  });

  it('atualizarRegistroHistorico edita nota, carga horária e situação no histórico', async () => {
    const repo = criarRepositorioIsolado('repo-historico-editar-1');
    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const { materia } = await repo.lancarHistoricoRapido({
      nome: 'Física I',
      semestreNome: '2025.1',
      cargaHoraria: 60,
      situacao: 'Aprovado',
      notaFinal: 7.0,
    });

    const editada = await repo.atualizarRegistroHistorico(materia.id, {
      nome: 'Física Experimental I',
      cargaHoraria: 80,
      situacao: 'Reprovado por nota',
      notaFinal: 4.5,
    });

    expect(editada.nome).toBe('Física Experimental I');
    expect(editada.cargaHoraria).toBe(80);
    expect(editada.situacao).toBe('Reprovado por nota');
    expect(editada.notaFinal).toBe(4.5);

    const trancada = await repo.atualizarRegistroHistorico(materia.id, {
      situacao: 'Trancado',
      notaFinal: 4.5,
    });
    expect(trancada.situacao).toBe('Trancado');
    expect(trancada.notaFinal).toBeNull();
  });

  it('fecharSemestre arquiva o Semestre ativo, persiste notas/situações finais e cria/ativa o próximo Semestre atomicamente', async () => {
    const repo = criarRepositorioIsolado('repo-fechar-semestre-1');
    await repo.carregarDadosDemonstracao();

    const estadoAntes = await repo.carregarEstado();
    const semestreAtivo = estadoAntes.semestres.find((s) => s.ativo)!;
    expect(semestreAtivo.nome).toBe('2026.2');

    const materiasAtivas = estadoAntes.materias.filter((m) => m.semestreId === semestreAtivo.id);
    expect(materiasAtivas).toHaveLength(3);

    const resultado = await repo.fecharSemestre({
      semestreId: semestreAtivo.id,
      materias: [
        { materiaId: 'mat_demo_ed2', situacao: 'Aprovado via VS', notaFinal: 6.0 },
        { materiaId: 'mat_demo_bd', situacao: 'Aprovado', notaFinal: 9.0 },
        { materiaId: 'mat_demo_redes', situacao: 'Trancado', notaFinal: null },
      ],
      proximoSemestre: {
        nome: '2027.1',
        dataInicio: '2027-03-08',
        dataFim: '2027-07-16',
      },
    });

    expect(resultado.semestreArquivado.id).toBe(semestreAtivo.id);
    expect(resultado.semestreArquivado.arquivado).toBe(true);
    expect(resultado.semestreArquivado.ativo).toBe(false);

    expect(resultado.novoSemestre.nome).toBe('2027.1');
    expect(resultado.novoSemestre.ativo).toBe(true);
    expect(resultado.novoSemestre.arquivado).toBe(false);

    const estadoDepois = await repo.carregarEstado();
    const ativos = estadoDepois.semestres.filter((s) => s.ativo);
    expect(ativos).toHaveLength(1);
    expect(ativos[0].nome).toBe('2027.1');

    const arquivados = estadoDepois.semestres.filter((s) => s.arquivado);
    expect(arquivados.map((s) => s.nome).sort()).toEqual(['2026.1', '2026.2']);

    // CR geral: 2026.1 (8.2, 8.8) + 2026.2 (6.0, 9.0; Redes Trancado fora) = 32.0 / 4 = 8.0
    // Horas concluídas: 60 + 60 + 60 + 60 = 240h (Redes Trancado não soma)
    const resumo = calcularResumoHistorico(
      estadoDepois.curso,
      estadoDepois.semestres,
      estadoDepois.materias,
    );
    expect(resumo.crGeral).toBeCloseTo(8.0, 4);
    expect(resumo.progressoCurso.horasConcluidas).toBe(240);
  });
});
