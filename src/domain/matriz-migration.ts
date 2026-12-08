import { ItemMatriz, Materia, MatrizCurricular, PeriodoMatriz, Semestre } from './types';

export interface ResultadoAutoGeracaoMatriz {
  matrizCurricular: MatrizCurricular | null;
  materias: Materia[];
}

export function normalizarNomeMateria(nome: string): string {
  return nome
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function compararSemestresCronologicamente(a: Semestre, b: Semestre): number {
  const porInicio = a.dataInicio.localeCompare(b.dataInicio);
  if (porInicio !== 0) return porInicio;
  const porNome = a.nome.localeCompare(b.nome);
  if (porNome !== 0) return porNome;
  return a.criadoEm.localeCompare(b.criadoEm);
}

/**
 * Gera automaticamente a Matriz Curricular a partir dos Semestres e Matérias existentes
 * em ordem cronológica (1º semestre com matérias → 1º período, 2º → 2º período, etc.),
 * sem pré-requisitos, vinculando cada Matéria ao seu Item da Matriz.
 *
 * Reprovações/recursadas com o mesmo nome normalizado compartilham o mesmo Item da Matriz
 * no período mais antigo em que apareceram. Matérias cujo semestreId não existe vão para Optativas.
 */
export function gerarMatrizCurricularAutomatica(
  semestres: Semestre[],
  materias: Materia[],
  agoraIso: string = new Date().toISOString(),
): ResultadoAutoGeracaoMatriz {
  if (materias.length === 0) {
    return {
      matrizCurricular: null,
      materias,
    };
  }

  const semestresOrdenados = [...semestres].sort(compararSemestresCronologicamente);
  const materiasPorSemestre = new Map<string, Materia[]>();
  const semestreIdsExistentes = new Set(semestresOrdenados.map((s) => s.id));
  const materiasOrfas: Materia[] = [];

  for (const materia of materias) {
    if (!semestreIdsExistentes.has(materia.semestreId)) {
      materiasOrfas.push(materia);
      continue;
    }
    const lista = materiasPorSemestre.get(materia.semestreId);
    if (lista) {
      lista.push(materia);
    } else {
      materiasPorSemestre.set(materia.semestreId, [materia]);
    }
  }

  const periodos: PeriodoMatriz[] = [];
  const itens: ItemMatriz[] = [];
  const itemPorNomeNormalizado = new Map<string, ItemMatriz>();
  const itemIdPorMateriaId = new Map<string, string>();
  let sequenciaPeriodo = 0;
  let sequenciaItem = 0;

  for (const semestre of semestresOrdenados) {
    const materiasDoSemestre = materiasPorSemestre.get(semestre.id);
    if (!materiasDoSemestre || materiasDoSemestre.length === 0) {
      continue;
    }

    let periodoCriadoParaSemestre = false;
    let numeroPeriodoAtual = sequenciaPeriodo + 1;

    for (const materia of materiasDoSemestre) {
      const chaveNome = normalizarNomeMateria(materia.nome);
      const existente = itemPorNomeNormalizado.get(chaveNome);
      if (existente) {
        itemIdPorMateriaId.set(materia.id, existente.id);
        continue;
      }

      if (!periodoCriadoParaSemestre) {
        sequenciaPeriodo += 1;
        numeroPeriodoAtual = sequenciaPeriodo;
        periodos.push({ numero: numeroPeriodoAtual });
        periodoCriadoParaSemestre = true;
      }

      sequenciaItem += 1;
      const novoItem: ItemMatriz = {
        id: `item_auto_${sequenciaItem}`,
        nome: materia.nome.trim(),
        cargaHoraria: materia.cargaHoraria,
        periodo: numeroPeriodoAtual,
        optativa: false,
        preRequisitos: [],
        planejada: false,
      };
      itens.push(novoItem);
      itemPorNomeNormalizado.set(chaveNome, novoItem);
      itemIdPorMateriaId.set(materia.id, novoItem.id);
    }
  }

  for (const materia of materiasOrfas) {
    const chaveNome = normalizarNomeMateria(materia.nome);
    const existente = itemPorNomeNormalizado.get(chaveNome);
    if (existente) {
      itemIdPorMateriaId.set(materia.id, existente.id);
      continue;
    }

    sequenciaItem += 1;
    const novoItem: ItemMatriz = {
      id: `item_auto_${sequenciaItem}`,
      nome: materia.nome.trim(),
      cargaHoraria: materia.cargaHoraria,
      periodo: null,
      optativa: true,
      preRequisitos: [],
      planejada: false,
    };
    itens.push(novoItem);
    itemPorNomeNormalizado.set(chaveNome, novoItem);
    itemIdPorMateriaId.set(materia.id, novoItem.id);
  }

  const materiasVinculadas = materias.map((materia) => {
    const itemMatrizId = itemIdPorMateriaId.get(materia.id);
    return itemMatrizId ? { ...materia, itemMatrizId } : materia;
  });

  return {
    matrizCurricular: {
      origem: 'auto',
      periodos,
      itens,
      atualizadaEm: agoraIso,
    },
    materias: materiasVinculadas,
  };
}
