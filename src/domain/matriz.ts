import { ItemMatriz, Materia, MatrizCurricular, SITUACOES_QUE_SOMAM_HORAS } from './types';

export type StatusItemMatriz =
  | 'concluida'
  | 'em_curso'
  | 'planejada'
  | 'disponivel'
  | 'bloqueada';

export type FiltroStatusMatriz = 'todas' | StatusItemMatriz;

export const FILTROS_STATUS_MATRIZ: readonly { id: FiltroStatusMatriz; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'disponivel', label: 'Disponíveis' },
  { id: 'em_curso', label: 'Em curso' },
  { id: 'planejada', label: 'Planejadas' },
  { id: 'bloqueada', label: 'Bloqueadas' },
  { id: 'concluida', label: 'Concluídas' },
];

export type TipoResumoPeriodo =
  | 'vazio'
  | 'concluido'
  | 'em_curso'
  | 'planejado'
  | 'disponivel'
  | 'bloqueado';

export interface ResumoPeriodoMatriz {
  tipo: TipoResumoPeriodo;
  rotulo: string;
  totalItens: number;
  totalHoras: number;
  contagens: Record<StatusItemMatriz, number>;
}

export interface PreRequisitoInfo {
  id: string;
  nome: string;
  cumprido: boolean;
}

export interface ItemMatrizResolvido {
  item: ItemMatriz;
  status: StatusItemMatriz;
  materiasVinculadas: Materia[];
  materiaConcluida?: Materia;
  materiaAtiva?: Materia;
  preRequisitos: PreRequisitoInfo[];
  preRequisitosCumpridos: PreRequisitoInfo[];
  preRequisitosPendentes: PreRequisitoInfo[];
  possuiCicloPreRequisito: boolean;
}

function selecionarMateriaConcluida(materias: Materia[]): Materia | undefined {
  const concluidas = materias.filter((m) => SITUACOES_QUE_SOMAM_HORAS.has(m.situacao));
  if (concluidas.length === 0) return undefined;
  return concluidas.find((m) => m.notaFinal !== null && m.notaFinal !== undefined) ?? concluidas[0];
}

function selecionarMateriaAtiva(materias: Materia[]): Materia | undefined {
  return materias.find((m) => m.situacao === 'Em curso' || m.situacao === 'Em VS');
}

function detectarNosEmCiclo(itemPorId: Map<string, ItemMatriz>): Set<string> {
  const emCiclo = new Set<string>();
  const estado = new Map<string, 'visitando' | 'visitado'>();
  const caminho: string[] = [];

  function dfs(id: string) {
    estado.set(id, 'visitando');
    caminho.push(id);

    const item = itemPorId.get(id);
    if (item) {
      for (const prereqId of item.preRequisitos) {
        if (!itemPorId.has(prereqId)) continue;
        const estadoVizinho = estado.get(prereqId);
        if (estadoVizinho === 'visitando') {
          const inicioCiclo = caminho.indexOf(prereqId);
          for (let i = inicioCiclo; i < caminho.length; i++) {
            emCiclo.add(caminho[i]);
          }
        } else if (!estadoVizinho) {
          dfs(prereqId);
        }
      }
    }

    caminho.pop();
    estado.set(id, 'visitado');
  }

  for (const id of itemPorId.keys()) {
    if (!estado.has(id)) {
      dfs(id);
    }
  }

  return emCiclo;
}

export function resolverItensMatriz(
  itens: ItemMatriz[],
  materias: Materia[],
): Map<string, ItemMatrizResolvido> {
  const itemPorId = new Map<string, ItemMatriz>();
  for (const item of itens) {
    itemPorId.set(item.id, item);
  }

  const materiasPorItemId = new Map<string, Materia[]>();
  for (const materia of materias) {
    if (!materia.itemMatrizId) continue;
    const lista = materiasPorItemId.get(materia.itemMatrizId);
    if (lista) {
      lista.push(materia);
    } else {
      materiasPorItemId.set(materia.itemMatrizId, [materia]);
    }
  }

  const concluidosIds = new Set<string>();
  const materiaConcluidaPorItemId = new Map<string, Materia>();
  const materiaAtivaPorItemId = new Map<string, Materia>();

  for (const item of itens) {
    const vinculadas = materiasPorItemId.get(item.id) ?? [];
    const concluida = selecionarMateriaConcluida(vinculadas);
    if (concluida) {
      concluidosIds.add(item.id);
      materiaConcluidaPorItemId.set(item.id, concluida);
    }
    const ativa = selecionarMateriaAtiva(vinculadas);
    if (ativa) {
      materiaAtivaPorItemId.set(item.id, ativa);
    }
  }

  const nosEmCiclo = detectarNosEmCiclo(itemPorId);
  const resultado = new Map<string, ItemMatrizResolvido>();

  for (const item of itens) {
    const materiasVinculadas = materiasPorItemId.get(item.id) ?? [];
    const materiaConcluida = materiaConcluidaPorItemId.get(item.id);
    const materiaAtiva = materiaAtivaPorItemId.get(item.id);

    const vistos = new Set<string>();
    const preRequisitos: PreRequisitoInfo[] = [];
    for (const prereqId of item.preRequisitos) {
      if (vistos.has(prereqId)) continue;
      vistos.add(prereqId);
      const alvo = itemPorId.get(prereqId);
      if (!alvo) continue;
      preRequisitos.push({
        id: alvo.id,
        nome: alvo.nome,
        cumprido: concluidosIds.has(alvo.id),
      });
    }

    const preRequisitosCumpridos = preRequisitos.filter((p) => p.cumprido);
    const preRequisitosPendentes = preRequisitos.filter((p) => !p.cumprido);
    const possuiCicloPreRequisito = nosEmCiclo.has(item.id);

    let status: StatusItemMatriz;
    if (materiaConcluida) {
      status = 'concluida';
    } else if (materiaAtiva) {
      status = 'em_curso';
    } else if (item.planejada) {
      status = 'planejada';
    } else if (preRequisitosPendentes.length > 0) {
      status = 'bloqueada';
    } else {
      status = 'disponivel';
    }

    resultado.set(item.id, {
      item,
      status,
      materiasVinculadas,
      materiaConcluida,
      materiaAtiva,
      preRequisitos,
      preRequisitosCumpridos,
      preRequisitosPendentes,
      possuiCicloPreRequisito,
    });
  }

  return resultado;
}

export function resumirPeriodoMatriz(itensResolvidos: ItemMatrizResolvido[]): ResumoPeriodoMatriz {
  const contagens: Record<StatusItemMatriz, number> = {
    concluida: 0,
    em_curso: 0,
    planejada: 0,
    disponivel: 0,
    bloqueada: 0,
  };

  let totalHoras = 0;
  for (const resolvido of itensResolvidos) {
    contagens[resolvido.status] += 1;
    totalHoras += resolvido.item.cargaHoraria;
  }

  const totalItens = itensResolvidos.length;

  if (totalItens === 0) {
    return { tipo: 'vazio', rotulo: 'vazio', totalItens, totalHoras, contagens };
  }

  if (contagens.concluida === totalItens) {
    return { tipo: 'concluido', rotulo: 'concluído', totalItens, totalHoras, contagens };
  }

  if (contagens.em_curso > 0) {
    return { tipo: 'em_curso', rotulo: 'em curso', totalItens, totalHoras, contagens };
  }

  if (contagens.planejada > 0) {
    const rotulo =
      contagens.planejada === 1 ? '1 planejada' : `${contagens.planejada} planejadas`;
    return { tipo: 'planejado', rotulo, totalItens, totalHoras, contagens };
  }

  if (contagens.disponivel > 0) {
    const rotulo =
      contagens.disponivel === 1 ? '1 disponível' : `${contagens.disponivel} disponíveis`;
    return { tipo: 'disponivel', rotulo, totalItens, totalHoras, contagens };
  }

  return { tipo: 'bloqueado', rotulo: 'bloqueado', totalItens, totalHoras, contagens };
}

export function filtrarItensMatriz(
  itensResolvidos: ItemMatrizResolvido[],
  filtro: FiltroStatusMatriz,
): ItemMatrizResolvido[] {
  if (filtro === 'todas') {
    return itensResolvidos;
  }
  return itensResolvidos.filter((item) => item.status === filtro);
}

export function obterItensPlanejadosMatriz(
  matrizCurricular: MatrizCurricular | null,
  materias: Materia[],
): ItemMatrizResolvido[] {
  if (!matrizCurricular || matrizCurricular.itens.length === 0) {
    return [];
  }
  const resolvidos = resolverItensMatriz(matrizCurricular.itens, materias);
  return matrizCurricular.itens
    .map((item) => resolvidos.get(item.id))
    .filter((r): r is ItemMatrizResolvido => Boolean(r && r.status === 'planejada'));
}
