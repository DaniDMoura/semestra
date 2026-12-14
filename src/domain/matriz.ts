import {
  ItemMatriz,
  Materia,
  MatrizCurricular,
  PeriodoMatriz,
  PeriodoMatrizInput,
  SITUACOES_QUE_SOMAM_HORAS,
} from './types';

export type StatusItemMatriz =
  | 'concluida'
  | 'em_curso'
  | 'planejada'
  | 'disponivel'
  | 'bloqueada';

export type FiltroStatusMatriz = 'todas' | StatusItemMatriz;

export const ROTULO_STATUS_ITEM_MATRIZ: Record<
  StatusItemMatriz,
  { singular: string; plural: string }
> = {
  concluida: { singular: 'Concluída', plural: 'Concluídas' },
  em_curso: { singular: 'Em curso', plural: 'Em curso' },
  planejada: { singular: 'Planejada', plural: 'Planejadas' },
  disponivel: { singular: 'Disponível', plural: 'Disponíveis' },
  bloqueada: { singular: 'Bloqueada', plural: 'Bloqueadas' },
};

export const FILTROS_STATUS_MATRIZ: readonly { id: FiltroStatusMatriz; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'disponivel', label: ROTULO_STATUS_ITEM_MATRIZ.disponivel.plural },
  { id: 'em_curso', label: ROTULO_STATUS_ITEM_MATRIZ.em_curso.plural },
  { id: 'planejada', label: ROTULO_STATUS_ITEM_MATRIZ.planejada.plural },
  { id: 'bloqueada', label: ROTULO_STATUS_ITEM_MATRIZ.bloqueada.plural },
  { id: 'concluida', label: ROTULO_STATUS_ITEM_MATRIZ.concluida.plural },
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

export interface DependenteInfo {
  id: string;
  nome: string;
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
  dependentes: DependenteInfo[];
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

export interface AnaliseCiclosPreRequisitos {
  nosEmCiclo: Set<string>;
  ciclos: string[][];
}

export function analisarCiclosPreRequisitos(itens: ItemMatriz[]): AnaliseCiclosPreRequisitos {
  const itemPorId = new Map<string, ItemMatriz>();
  for (const item of itens) {
    itemPorId.set(item.id, item);
  }

  const nosEmCiclo = new Set<string>();
  const ciclos: string[][] = [];
  const ciclosRegistrados = new Set<string>();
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
          const cicloIds = [...caminho.slice(inicioCiclo), prereqId];
          for (let i = inicioCiclo; i < caminho.length; i++) {
            nosEmCiclo.add(caminho[i]);
          }
          const chaveCanon = [...cicloIds].sort().join('|');
          if (!ciclosRegistrados.has(chaveCanon)) {
            ciclosRegistrados.add(chaveCanon);
            ciclos.push(cicloIds);
          }
        } else if (!estadoVizinho) {
          dfs(prereqId);
        }
      }
    }

    caminho.pop();
    estado.set(id, 'visitado');
  }

  for (const item of itens) {
    if (!estado.has(item.id)) {
      dfs(item.id);
    }
  }

  return { nosEmCiclo, ciclos };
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

  const { nosEmCiclo } = analisarCiclosPreRequisitos(itens);
  const dependentesPorItemId = new Map<string, DependenteInfo[]>();
  for (const item of itens) {
    const vistosPrereq = new Set<string>();
    for (const prereqId of item.preRequisitos) {
      if (vistosPrereq.has(prereqId) || !itemPorId.has(prereqId)) continue;
      vistosPrereq.add(prereqId);
      const lista = dependentesPorItemId.get(prereqId);
      const info: DependenteInfo = { id: item.id, nome: item.nome };
      if (lista) {
        lista.push(info);
      } else {
        dependentesPorItemId.set(prereqId, [info]);
      }
    }
  }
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
      dependentes: dependentesPorItemId.get(item.id) ?? [],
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

export interface ValidacaoCicloPreRequisito {
  valido: boolean;
  cicloNomes?: string[];
  mensagem?: string;
}

/**
 * Valida se atribuir `novosPreRequisitos` ao item `itemId` criaria uma
 * dependência circular (auto-dependência, ciclo direto ou transitivo).
 */
export function validarPreRequisitosSemCiclo(
  itens: ItemMatriz[],
  itemId: string,
  novosPreRequisitos: string[],
): ValidacaoCicloPreRequisito {
  const itemPorId = new Map<string, ItemMatriz>(itens.map((i) => [i.id, i]));
  const nomeItem = (id: string) => itemPorId.get(id)?.nome ?? id;

  if (novosPreRequisitos.includes(itemId)) {
    return {
      valido: false,
      cicloNomes: [nomeItem(itemId), nomeItem(itemId)],
      mensagem: `Dependência circular: "${nomeItem(itemId)}" não pode ser pré-requisito de si mesma.`,
    };
  }

  const itensSimulados = itens.map((item) =>
    item.id === itemId ? { ...item, preRequisitos: novosPreRequisitos } : item,
  );
  const { ciclos } = analisarCiclosPreRequisitos(itensSimulados);
  const cicloComItem = ciclos.find((ciclo) => ciclo.includes(itemId));

  if (cicloComItem) {
    const corpo = cicloComItem.slice(0, -1);
    const idx = corpo.indexOf(itemId);
    const rotacionado = [...corpo.slice(idx), ...corpo.slice(0, idx), itemId];
    const cicloNomes = rotacionado.map(nomeItem);
    return {
      valido: false,
      cicloNomes,
      mensagem: `Dependência circular detectada: ${cicloNomes.join(' → ')}.`,
    };
  }

  return { valido: true };
}

function ordenarPeriodos(periodos: PeriodoMatriz[]): PeriodoMatriz[] {
  return [...periodos].sort((a, b) => a.numero - b.numero);
}

export function adicionarPeriodoNaMatriz(
  matriz: MatrizCurricular | null,
  input?: PeriodoMatrizInput,
  agoraIso: string = new Date().toISOString(),
): MatrizCurricular {
  const base: MatrizCurricular = matriz ?? {
    origem: 'manual',
    periodos: [],
    itens: [],
    atualizadaEm: agoraIso,
  };

  const maiorNumero = base.periodos.reduce((max, p) => Math.max(max, p.numero), 0);
  const numero =
    input?.numero !== undefined && Number.isInteger(input.numero) && input.numero > 0
      ? input.numero
      : maiorNumero + 1;

  if (base.periodos.some((p) => p.numero === numero)) {
    throw new Error(`Já existe um período com o número ${numero}.`);
  }

  const nomeLimpo = input?.nome?.trim();
  const novoPeriodo: PeriodoMatriz = nomeLimpo ? { numero, nome: nomeLimpo } : { numero };

  return {
    ...base,
    periodos: ordenarPeriodos([...base.periodos, novoPeriodo]),
    atualizadaEm: agoraIso,
  };
}

export function atualizarPeriodoNaMatriz(
  matriz: MatrizCurricular,
  numeroAtual: number,
  input: PeriodoMatrizInput,
  agoraIso: string = new Date().toISOString(),
): MatrizCurricular {
  const existente = matriz.periodos.find((p) => p.numero === numeroAtual);
  if (!existente) {
    throw new Error(`Período ${numeroAtual} não encontrado.`);
  }

  const novoNumero =
    input.numero !== undefined && Number.isInteger(input.numero) && input.numero > 0
      ? input.numero
      : numeroAtual;

  if (novoNumero !== numeroAtual && matriz.periodos.some((p) => p.numero === novoNumero)) {
    throw new Error(`Já existe um período com o número ${novoNumero}.`);
  }

  const nomeLimpo = input.nome !== undefined ? input.nome.trim() : existente.nome?.trim();
  const periodoAtualizado: PeriodoMatriz = nomeLimpo
    ? { numero: novoNumero, nome: nomeLimpo }
    : { numero: novoNumero };

  const periodos = ordenarPeriodos(
    matriz.periodos.map((p) => (p.numero === numeroAtual ? periodoAtualizado : p)),
  );

  const itens =
    novoNumero !== numeroAtual
      ? matriz.itens.map((item) =>
          !item.optativa && item.periodo === numeroAtual
            ? { ...item, periodo: novoNumero }
            : item,
        )
      : matriz.itens;

  return {
    ...matriz,
    periodos,
    itens,
    atualizadaEm: agoraIso,
  };
}

export function excluirPeriodoNaMatriz(
  matriz: MatrizCurricular,
  numero: number,
  agoraIso: string = new Date().toISOString(),
): { matriz: MatrizCurricular; itensRemovidosIds: string[] } {
  const itensRemovidosIds = matriz.itens
    .filter((item) => !item.optativa && item.periodo === numero)
    .map((item) => item.id);
  const removidosSet = new Set(itensRemovidosIds);

  const periodos = matriz.periodos.filter((p) => p.numero !== numero);
  const itens = matriz.itens
    .filter((item) => !removidosSet.has(item.id))
    .map((item) => ({
      ...item,
      preRequisitos: item.preRequisitos.filter((prereqId) => !removidosSet.has(prereqId)),
    }));

  return {
    matriz: {
      ...matriz,
      periodos,
      itens,
      atualizadaEm: agoraIso,
    },
    itensRemovidosIds,
  };
}

export function removerItemDaMatriz(
  matriz: MatrizCurricular,
  itemId: string,
  agoraIso: string = new Date().toISOString(),
): MatrizCurricular {
  return {
    ...matriz,
    itens: matriz.itens
      .filter((item) => item.id !== itemId)
      .map((item) => ({
        ...item,
        preRequisitos: item.preRequisitos.filter((prereqId) => prereqId !== itemId),
      })),
    atualizadaEm: agoraIso,
  };
}
