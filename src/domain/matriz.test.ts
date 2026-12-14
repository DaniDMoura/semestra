import { describe, it, expect } from 'vitest';
import { ItemMatriz, Materia, MatrizCurricular } from './types';
import {
  FILTROS_STATUS_MATRIZ,
  adicionarPeriodoNaMatriz,
  atualizarPeriodoNaMatriz,
  excluirPeriodoNaMatriz,
  filtrarItensMatriz,
  removerItemDaMatriz,
  resolverItensMatriz,
  resumirPeriodoMatriz,
  validarPreRequisitosSemCiclo,
} from './matriz';

function criarItem(partial: Partial<ItemMatriz> & { id: string; nome: string }): ItemMatriz {
  return {
    cargaHoraria: 60,
    periodo: 1,
    optativa: false,
    preRequisitos: [],
    planejada: false,
    ...partial,
  };
}

function criarMateria(
  partial: Partial<Materia> & { id: string; nome: string; situacao: Materia['situacao'] },
): Materia {
  return {
    semestreId: 'sem_1',
    itemMatrizId: null,
    icone: 'code',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia: 'simples',
    notaFinal: null,
    encontros: [],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...partial,
  };
}

describe('Motor de Pré-requisitos e Status Automático (matriz.ts)', () => {
  it('deriva status Concluída, Em curso, Planejada, Disponível e Bloqueada com precedência estrita', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'prog1', nome: 'Programação I', periodo: 1 }),
      criarItem({ id: 'calc1', nome: 'Cálculo I', periodo: 1 }),
      criarItem({ id: 'alg', nome: 'Álgebra Linear', periodo: 1, planejada: true, semestrePlanejado: '2027.1' }),
      criarItem({ id: 'prog2', nome: 'Programação II', periodo: 2, preRequisitos: ['prog1'] }),
      criarItem({ id: 'calc2', nome: 'Cálculo II', periodo: 2, preRequisitos: ['calc1'] }),
      criarItem({ id: 'opt1', nome: 'Tópicos Especiais', periodo: null, optativa: true }),
    ];

    const materias: Materia[] = [
      criarMateria({
        id: 'm1',
        nome: 'Programação I',
        itemMatrizId: 'prog1',
        situacao: 'Aprovado',
        notaFinal: 8.5,
      }),
      criarMateria({
        id: 'm2',
        nome: 'Cálculo I',
        itemMatrizId: 'calc1',
        situacao: 'Em curso',
      }),
    ];

    const resolvidos = resolverItensMatriz(itens, materias);

    expect(resolvidos.get('prog1')?.status).toBe('concluida');
    expect(resolvidos.get('prog1')?.materiaConcluida?.id).toBe('m1');

    expect(resolvidos.get('calc1')?.status).toBe('em_curso');
    expect(resolvidos.get('calc1')?.materiaAtiva?.id).toBe('m2');

    expect(resolvidos.get('alg')?.status).toBe('planejada');

    // Programação I foi concluída → Programação II está Disponível com pré-req cumprido
    const prog2 = resolvidos.get('prog2');
    expect(prog2?.status).toBe('disponivel');
    expect(prog2?.preRequisitosCumpridos.map((p) => p.nome)).toEqual(['Programação I']);
    expect(prog2?.preRequisitosPendentes).toEqual([]);

    // Cálculo I está apenas Em curso → Cálculo II continua Bloqueada
    const calc2 = resolvidos.get('calc2');
    expect(calc2?.status).toBe('bloqueada');
    expect(calc2?.preRequisitosPendentes.map((p) => p.nome)).toEqual(['Cálculo I']);

    // Optativa sem pré-requisitos → Disponível
    expect(resolvidos.get('opt1')?.status).toBe('disponivel');
  });

  it('trata reprovações e recursadas sem liberar matérias dependentes prematuramente, liberando apenas com Aprovado, Aprovado via VS ou Dispensado', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'ed1', nome: 'Estruturas de Dados I', periodo: 1 }),
      criarItem({ id: 'ed2', nome: 'Estruturas de Dados II', periodo: 2, preRequisitos: ['ed1'] }),
      criarItem({ id: 'bd1', nome: 'Banco de Dados I', periodo: 1 }),
      criarItem({ id: 'bd2', nome: 'Banco de Dados II', periodo: 2, preRequisitos: ['bd1'] }),
      criarItem({ id: 'ing', nome: 'Inglês Técnico', periodo: 1 }),
      criarItem({ id: 'com', nome: 'Comunicação Técnica', periodo: 2, preRequisitos: ['ing'] }),
      criarItem({ id: 'fis', nome: 'Física I', periodo: 1 }),
      criarItem({ id: 'fis2', nome: 'Física II', periodo: 2, preRequisitos: ['fis'] }),
    ];

    // Caso 1: Reprovado por nota em 2026.1 e recursando (Em VS) em 2026.2 → NÃO libera dependente
    const materiasAntesDePassar: Materia[] = [
      criarMateria({ id: 'm_ed1_1', semestreId: '2026.1', nome: 'Estruturas de Dados I', itemMatrizId: 'ed1', situacao: 'Reprovado por nota', notaFinal: 3.5 }),
      criarMateria({ id: 'm_ed1_2', semestreId: '2026.2', nome: 'Estruturas de Dados I', itemMatrizId: 'ed1', situacao: 'Em VS' }),
      // Reprovado por falta e Trancado também não liberam
      criarMateria({ id: 'm_fis_1', semestreId: '2026.1', nome: 'Física I', itemMatrizId: 'fis', situacao: 'Reprovado por falta', notaFinal: 5.0 }),
      criarMateria({ id: 'm_fis_2', semestreId: '2026.2', nome: 'Física I', itemMatrizId: 'fis', situacao: 'Trancado' }),
      // Aprovado via VS libera
      criarMateria({ id: 'm_bd1_1', semestreId: '2026.1', nome: 'Banco de Dados I', itemMatrizId: 'bd1', situacao: 'Reprovado por nota', notaFinal: 4.5 }),
      criarMateria({ id: 'm_bd1_2', semestreId: '2026.2', nome: 'Banco de Dados I', itemMatrizId: 'bd1', situacao: 'Aprovado via VS', notaFinal: 6.0 }),
      // Dispensado libera
      criarMateria({ id: 'm_ing_1', semestreId: '2026.1', nome: 'Inglês Técnico', itemMatrizId: 'ing', situacao: 'Dispensado', notaFinal: null }),
    ];

    const antes = resolverItensMatriz(itens, materiasAntesDePassar);
    expect(antes.get('ed1')?.status).toBe('em_curso');
    expect(antes.get('ed2')?.status).toBe('bloqueada');
    expect(antes.get('ed2')?.preRequisitosPendentes.map((p) => p.nome)).toEqual(['Estruturas de Dados I']);

    expect(antes.get('fis')?.status).toBe('disponivel');
    expect(antes.get('fis2')?.status).toBe('bloqueada');

    expect(antes.get('bd1')?.status).toBe('concluida');
    expect(antes.get('bd1')?.materiaConcluida?.notaFinal).toBe(6.0);
    expect(antes.get('bd2')?.status).toBe('disponivel');

    expect(antes.get('ing')?.status).toBe('concluida');
    expect(antes.get('com')?.status).toBe('disponivel');

    // Caso 2: Ao concluir a recursada de ED I como Aprovado → ED II é liberada
    const materiasDepoisDePassar: Materia[] = [
      ...materiasAntesDePassar.filter((m) => m.id !== 'm_ed1_2'),
      criarMateria({ id: 'm_ed1_2', semestreId: '2026.2', nome: 'Estruturas de Dados I', itemMatrizId: 'ed1', situacao: 'Aprovado', notaFinal: 7.8 }),
    ];
    const depois = resolverItensMatriz(itens, materiasDepoisDePassar);
    expect(depois.get('ed1')?.status).toBe('concluida');
    expect(depois.get('ed2')?.status).toBe('disponivel');
  });

  it('respeita cadeias multi-hop (A → B → C) sem pular elos intermediários', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'a', nome: 'Programação I', periodo: 1 }),
      criarItem({ id: 'b', nome: 'Estruturas de Dados', periodo: 2, preRequisitos: ['a'] }),
      criarItem({ id: 'c', nome: 'Algoritmos e Grafos', periodo: 3, preRequisitos: ['b'] }),
      criarItem({ id: 'd', nome: 'Compiladores', periodo: 4, preRequisitos: ['b', 'c'] }),
    ];

    // Apenas A concluída: B fica disponível, mas C e D continuam bloqueadas
    const r1 = resolverItensMatriz(itens, [
      criarMateria({ id: 'ma', nome: 'Programação I', itemMatrizId: 'a', situacao: 'Aprovado', notaFinal: 9.0 }),
    ]);
    expect(r1.get('a')?.status).toBe('concluida');
    expect(r1.get('b')?.status).toBe('disponivel');
    expect(r1.get('c')?.status).toBe('bloqueada');
    expect(r1.get('c')?.preRequisitosPendentes.map((p) => p.nome)).toEqual(['Estruturas de Dados']);
    expect(r1.get('d')?.status).toBe('bloqueada');
    expect(r1.get('d')?.preRequisitosPendentes.map((p) => p.nome)).toEqual([
      'Estruturas de Dados',
      'Algoritmos e Grafos',
    ]);

    // A e B concluídas: C fica disponível; D ainda bloqueada apenas por C (B já cumprido)
    const r2 = resolverItensMatriz(itens, [
      criarMateria({ id: 'ma', nome: 'Programação I', itemMatrizId: 'a', situacao: 'Aprovado', notaFinal: 9.0 }),
      criarMateria({ id: 'mb', nome: 'Estruturas de Dados', itemMatrizId: 'b', situacao: 'Aprovado', notaFinal: 8.0 }),
    ]);
    expect(r2.get('c')?.status).toBe('disponivel');
    expect(r2.get('d')?.status).toBe('bloqueada');
    expect(r2.get('d')?.preRequisitosCumpridos.map((p) => p.nome)).toEqual(['Estruturas de Dados']);
    expect(r2.get('d')?.preRequisitosPendentes.map((p) => p.nome)).toEqual(['Algoritmos e Grafos']);

    // A, B e C concluídas: D finalmente disponível
    const r3 = resolverItensMatriz(itens, [
      criarMateria({ id: 'ma', nome: 'Programação I', itemMatrizId: 'a', situacao: 'Aprovado', notaFinal: 9.0 }),
      criarMateria({ id: 'mb', nome: 'Estruturas de Dados', itemMatrizId: 'b', situacao: 'Aprovado', notaFinal: 8.0 }),
      criarMateria({ id: 'mc', nome: 'Algoritmos e Grafos', itemMatrizId: 'c', situacao: 'Aprovado', notaFinal: 7.5 }),
    ]);
    expect(r3.get('d')?.status).toBe('disponivel');
    expect(r3.get('d')?.preRequisitosCumpridos.map((p) => p.nome)).toEqual([
      'Estruturas de Dados',
      'Algoritmos e Grafos',
    ]);
  });

  it('protege contra ciclos de pré-requisitos (auto-ciclo e ciclo mútuo) e ignora IDs inexistentes ou duplicados', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'self', nome: 'Auto Referência', preRequisitos: ['self'] }),
      criarItem({ id: 'x', nome: 'Disciplina X', preRequisitos: ['y', 'y', 'id_fantasma'] }),
      criarItem({ id: 'y', nome: 'Disciplina Y', preRequisitos: ['x'] }),
      criarItem({ id: 'z', nome: 'Disciplina Z', preRequisitos: ['id_fantasma'] }),
    ];

    const resolvidos = resolverItensMatriz(itens, []);

    expect(resolvidos.get('self')?.status).toBe('bloqueada');
    expect(resolvidos.get('self')?.possuiCicloPreRequisito).toBe(true);

    expect(resolvidos.get('x')?.status).toBe('bloqueada');
    expect(resolvidos.get('x')?.possuiCicloPreRequisito).toBe(true);
    expect(resolvidos.get('x')?.preRequisitos.map((p) => p.id)).toEqual(['y']);

    expect(resolvidos.get('y')?.status).toBe('bloqueada');
    expect(resolvidos.get('y')?.possuiCicloPreRequisito).toBe(true);

    // ID fantasma não existe na matriz, não deve travar nem bloquear
    expect(resolvidos.get('z')?.status).toBe('disponivel');
    expect(resolvidos.get('z')?.possuiCicloPreRequisito).toBe(false);
  });

  it('resume o estado agregado e total de horas de cada Período (concluído, em curso, planejadas, disponíveis, bloqueado, vazio)', () => {
    const itens: ItemMatriz[] = [
      // 1º período: todos concluídos (120h)
      criarItem({ id: 'p1_1', nome: 'Prog I', periodo: 1, cargaHoraria: 60 }),
      criarItem({ id: 'p1_2', nome: 'Calc I', periodo: 1, cargaHoraria: 60 }),
      // 2º período: 1 concluída + 1 em curso (150h)
      criarItem({ id: 'p2_1', nome: 'Prog II', periodo: 2, cargaHoraria: 90, preRequisitos: ['p1_1'] }),
      criarItem({ id: 'p2_2', nome: 'Calc II', periodo: 2, cargaHoraria: 60, preRequisitos: ['p1_2'] }),
      // 3º período: 2 planejadas + 1 bloqueada (180h)
      criarItem({ id: 'p3_1', nome: 'BD I', periodo: 3, cargaHoraria: 60, planejada: true }),
      criarItem({ id: 'p3_2', nome: 'Redes I', periodo: 3, cargaHoraria: 60, planejada: true }),
      criarItem({ id: 'p3_3', nome: 'Grafos', periodo: 3, cargaHoraria: 60, preRequisitos: ['p2_2'] }),
      // 4º período: 1 disponível + 1 bloqueada (120h)
      criarItem({ id: 'p4_1', nome: 'ES I', periodo: 4, cargaHoraria: 60 }),
      criarItem({ id: 'p4_2', nome: 'Compiladores', periodo: 4, cargaHoraria: 60, preRequisitos: ['p3_3'] }),
      // 5º período: tudo bloqueado (120h)
      criarItem({ id: 'p5_1', nome: 'TCC I', periodo: 5, cargaHoraria: 60, preRequisitos: ['p4_2'] }),
      criarItem({ id: 'p5_2', nome: 'TCC II', periodo: 5, cargaHoraria: 60, preRequisitos: ['p5_1'] }),
    ];

    const materias: Materia[] = [
      criarMateria({ id: 'm1', nome: 'Prog I', itemMatrizId: 'p1_1', situacao: 'Aprovado', notaFinal: 9 }),
      criarMateria({ id: 'm2', nome: 'Calc I', itemMatrizId: 'p1_2', situacao: 'Dispensado' }),
      criarMateria({ id: 'm3', nome: 'Prog II', itemMatrizId: 'p2_1', situacao: 'Aprovado', notaFinal: 8 }),
      criarMateria({ id: 'm4', nome: 'Calc II', itemMatrizId: 'p2_2', situacao: 'Em curso' }),
    ];

    const resolvidos = resolverItensMatriz(itens, materias);
    const pegar = (ids: string[]) => ids.map((id) => resolvidos.get(id)!);

    expect(resumirPeriodoMatriz([])).toMatchObject({
      tipo: 'vazio',
      rotulo: 'vazio',
      totalItens: 0,
      totalHoras: 0,
    });

    expect(resumirPeriodoMatriz(pegar(['p1_1', 'p1_2']))).toMatchObject({
      tipo: 'concluido',
      rotulo: 'concluído',
      totalItens: 2,
      totalHoras: 120,
    });

    expect(resumirPeriodoMatriz(pegar(['p2_1', 'p2_2']))).toMatchObject({
      tipo: 'em_curso',
      rotulo: 'em curso',
      totalItens: 2,
      totalHoras: 150,
    });

    expect(resumirPeriodoMatriz(pegar(['p3_1', 'p3_2', 'p3_3']))).toMatchObject({
      tipo: 'planejado',
      rotulo: '2 planejadas',
      totalItens: 3,
      totalHoras: 180,
    });

    expect(resumirPeriodoMatriz(pegar(['p4_1', 'p4_2']))).toMatchObject({
      tipo: 'disponivel',
      rotulo: '1 disponível',
      totalItens: 2,
      totalHoras: 120,
    });

    expect(resumirPeriodoMatriz(pegar(['p5_1', 'p5_2']))).toMatchObject({
      tipo: 'bloqueado',
      rotulo: 'bloqueado',
      totalItens: 2,
      totalHoras: 120,
    });
  });

  it('filtra itens resolvidos por todos os 6 filtros de status (Todas, Disponíveis, Em curso, Planejadas, Bloqueadas, Concluídas)', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'c', nome: 'Concluída' }),
      criarItem({ id: 'e', nome: 'Em Curso' }),
      criarItem({ id: 'p', nome: 'Planejada', planejada: true }),
      criarItem({ id: 'd', nome: 'Disponível' }),
      criarItem({ id: 'b', nome: 'Bloqueada', preRequisitos: ['e'] }),
    ];
    const materias: Materia[] = [
      criarMateria({ id: 'mc', nome: 'Concluída', itemMatrizId: 'c', situacao: 'Aprovado', notaFinal: 8 }),
      criarMateria({ id: 'me', nome: 'Em Curso', itemMatrizId: 'e', situacao: 'Em curso' }),
    ];
    const lista = Array.from(resolverItensMatriz(itens, materias).values());

    expect(FILTROS_STATUS_MATRIZ.map((f) => f.label)).toEqual([
      'Todas',
      'Disponíveis',
      'Em curso',
      'Planejadas',
      'Bloqueadas',
      'Concluídas',
    ]);

    expect(filtrarItensMatriz(lista, 'todas')).toHaveLength(5);
    expect(filtrarItensMatriz(lista, 'disponivel').map((r) => r.item.id)).toEqual(['d']);
    expect(filtrarItensMatriz(lista, 'em_curso').map((r) => r.item.id)).toEqual(['e']);
    expect(filtrarItensMatriz(lista, 'planejada').map((r) => r.item.id)).toEqual(['p']);
    expect(filtrarItensMatriz(lista, 'bloqueada').map((r) => r.item.id)).toEqual(['b']);
    expect(filtrarItensMatriz(lista, 'concluida').map((r) => r.item.id)).toEqual(['c']);
  });
});

describe('matriz.ts — prevenção de ciclos e operações CRUD puras', () => {
  it('rejeita auto-dependência, ciclo direto (A ↔ B) e ciclo transitivo (A → B → C → A)', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'a', nome: 'Algoritmos', periodo: 1, preRequisitos: [] }),
      criarItem({ id: 'b', nome: 'Estruturas de Dados', periodo: 2, preRequisitos: ['a'] }),
      criarItem({ id: 'c', nome: 'Grafos', periodo: 3, preRequisitos: ['b'] }),
      criarItem({ id: 'd', nome: 'Cálculo I', periodo: 1, preRequisitos: [] }),
    ];

    // Auto-dependência
    const self = validarPreRequisitosSemCiclo(itens, 'a', ['a']);
    expect(self.valido).toBe(false);
    expect(self.mensagem).toMatch(/si mesma|circular/i);

    // Ciclo direto: A depende de B (B já depende de A)
    const direto = validarPreRequisitosSemCiclo(itens, 'a', ['b']);
    expect(direto.valido).toBe(false);
    expect(direto.mensagem).toMatch(/circular/i);

    // Ciclo transitivo: A depende de C (C → B → A)
    const transitivo = validarPreRequisitosSemCiclo(itens, 'a', ['c']);
    expect(transitivo.valido).toBe(false);
    expect(transitivo.mensagem).toMatch(/circular/i);

    // Grafo acíclico válido: C depende de B e D
    const valido = validarPreRequisitosSemCiclo(itens, 'c', ['b', 'd']);
    expect(valido.valido).toBe(true);
    expect(valido.mensagem).toBeUndefined();
  });

  it('cria matriz manual ao adicionar primeiro período, renomeia/renumera períodos e exclui período limpando referências pendentes', () => {
    const inicial = adicionarPeriodoNaMatriz(null, { nome: 'Ciclo Básico' });
    expect(inicial.origem).toBe('manual');
    expect(inicial.periodos).toEqual([{ numero: 1, nome: 'Ciclo Básico' }]);

    const comSegundo = adicionarPeriodoNaMatriz(inicial);
    expect(comSegundo.periodos.map((p) => p.numero)).toEqual([1, 2]);

    const matrizComItens: MatrizCurricular = {
      ...comSegundo,
      itens: [
        criarItem({ id: 'i1', nome: 'Prog I', periodo: 1 }),
        criarItem({ id: 'i2', nome: 'Prog II', periodo: 2, preRequisitos: ['i1'] }),
        criarItem({ id: 'opt1', nome: 'IA', periodo: null, optativa: true, preRequisitos: ['i1'] }),
      ],
    };

    // Renumerar período 2 para 3 atualiza o período do item i2
    const renumerada = atualizarPeriodoNaMatriz(matrizComItens, 2, { numero: 3, nome: 'Núcleo' });
    expect(renumerada.periodos).toEqual([
      { numero: 1, nome: 'Ciclo Básico' },
      { numero: 3, nome: 'Núcleo' },
    ]);
    expect(renumerada.itens.find((i) => i.id === 'i2')?.periodo).toBe(3);

    // Excluir período 1 remove i1 e limpa pré-requisitos pendentes em i2 e opt1
    const { matriz: aposExcluirPeriodo, itensRemovidosIds } = excluirPeriodoNaMatriz(renumerada, 1);
    expect(itensRemovidosIds).toEqual(['i1']);
    expect(aposExcluirPeriodo.periodos.map((p) => p.numero)).toEqual([3]);
    expect(aposExcluirPeriodo.itens.map((i) => i.id)).toEqual(['i2', 'opt1']);
    expect(aposExcluirPeriodo.itens.find((i) => i.id === 'i2')?.preRequisitos).toEqual([]);
    expect(aposExcluirPeriodo.itens.find((i) => i.id === 'opt1')?.preRequisitos).toEqual([]);
  });

  it('removerItemDaMatriz remove o item e limpa referências pendentes em outros itens', () => {
    const matriz: MatrizCurricular = {
      origem: 'manual',
      atualizadaEm: '2026-08-20T00:00:00.000Z',
      periodos: [{ numero: 1 }, { numero: 2 }],
      itens: [
        criarItem({ id: 'i1', nome: 'Cálculo I', periodo: 1 }),
        criarItem({ id: 'i2', nome: 'Cálculo II', periodo: 2, preRequisitos: ['i1'] }),
        criarItem({ id: 'i3', nome: 'Física II', periodo: 2, preRequisitos: ['i1', 'i2'] }),
      ],
    };

    const atualizada = removerItemDaMatriz(matriz, 'i1');
    expect(atualizada.itens.map((i) => i.id)).toEqual(['i2', 'i3']);
    expect(atualizada.itens.find((i) => i.id === 'i2')?.preRequisitos).toEqual([]);
    expect(atualizada.itens.find((i) => i.id === 'i3')?.preRequisitos).toEqual(['i2']);
  });

  it('deriva dependentes (desbloqueia) para cada Item da Matriz sem duplicatas', () => {
    const itens: ItemMatriz[] = [
      criarItem({ id: 'prog1', nome: 'Programação I', periodo: 1 }),
      criarItem({ id: 'ed', nome: 'Estrutura de Dados', periodo: 2, preRequisitos: ['prog1'] }),
      criarItem({ id: 'grafos', nome: 'Algoritmos e Grafos', periodo: 3, preRequisitos: ['ed'] }),
      criarItem({ id: 'bd', nome: 'Banco de Dados', periodo: 3, preRequisitos: ['ed', 'ed'] }),
    ];

    const resolvidos = resolverItensMatriz(itens, []);
    expect(resolvidos.get('prog1')?.dependentes).toEqual([
      { id: 'ed', nome: 'Estrutura de Dados' },
    ]);
    expect(resolvidos.get('ed')?.dependentes).toEqual([
      { id: 'grafos', nome: 'Algoritmos e Grafos' },
      { id: 'bd', nome: 'Banco de Dados' },
    ]);
    expect(resolvidos.get('grafos')?.dependentes).toEqual([]);
  });
});
