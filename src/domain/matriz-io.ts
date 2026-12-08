import { normalizarNomeMateria } from './matriz-migration';
import { Curso, ItemMatriz, Materia, MatrizCurricular, PeriodoMatriz } from './types';

export interface MateriaMatrizJson {
  nome: string;
  ch: number;
  prereq?: string[];
}

export interface PeriodoMatrizJson {
  numero: number;
  nome?: string;
  materias: MateriaMatrizJson[];
}

export interface MatrizCurricularExportJson {
  curso?: string;
  cargaHorariaTotal?: number;
  metaHorasComplementares?: number;
  periodos: PeriodoMatrizJson[];
  optativas?: MateriaMatrizJson[];
}

export interface PreviewImportacaoMatriz {
  cursoNome?: string;
  cargaHorariaTotal?: number;
  metaHorasComplementares?: number;
  totalMaterias: number;
  totalPeriodos: number;
  totalOptativas: number;
  totalPreRequisitos: number;
  materiasVinculadasHistorico: number;
  materiasHistoricoComoOptativas: number;
}

export interface ResultadoParseMatrizJson {
  valido: boolean;
  erros: string[];
  matriz?: MatrizCurricular;
  cursoMetadados?: {
    cargaHorariaTotal?: number;
    metaHorasComplementares?: number;
  };
  preview?: PreviewImportacaoMatriz;
}

export interface ResultadoAplicacaoMatrizImportada {
  matrizCurricular: MatrizCurricular;
  materias: Materia[];
  materiasVinculadas: number;
  optativasPreservadas: number;
}

export const ESQUEMA_JSON_MATRIZ_EXEMPLO = JSON.stringify(
  {
    curso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    metaHorasComplementares: 200,
    periodos: [
      {
        numero: 1,
        materias: [
          { nome: 'Programação I', ch: 60, prereq: [] },
          { nome: 'Cálculo I', ch: 60, prereq: [] },
        ],
      },
      {
        numero: 2,
        materias: [
          { nome: 'Estruturas de Dados', ch: 60, prereq: ['Programação I'] },
        ],
      },
    ],
    optativas: [
      { nome: 'Inteligência Artificial', ch: 60, prereq: ['Estruturas de Dados'] },
    ],
  },
  null,
  2,
);

export const PROMPT_IMPORTAR_MATRIZ_IA = `Extraia a matriz curricular completa do PDF anexado e responda APENAS com um JSON válido (sem explicações nem texto extra), seguindo exatamente este formato:

${ESQUEMA_JSON_MATRIZ_EXEMPLO}

Regras obrigatórias:
1. Agrupe todas as matérias obrigatórias em "periodos" com "numero" inteiro sequencial (1, 2, 3...) e lista "materias".
2. Cada matéria deve ter "nome" (string limpa), "ch" (carga horária em horas, número inteiro positivo) e "prereq" (lista de nomes exatos de outras matérias presentes no JSON; use [] se não houver pré-requisitos).
3. Se o PDF listar disciplinas optativas ou eletivas, inclua-as no array opcional "optativas" usando o mesmo formato ({ "nome", "ch", "prereq" }).
4. Inclua os campos opcionais "cargaHorariaTotal" e "metaHorasComplementares" apenas se constarem no documento.
5. Não invente pré-requisitos que não existam no JSON e garanta que não haja ciclos de pré-requisitos.`;

function ehObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function removerCercasMarkdown(texto: string): string {
  const limpo = texto.trim();
  const match = limpo.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : limpo;
}

interface ItemRascunho {
  id: string;
  nome: string;
  chaveNome: string;
  cargaHoraria: number;
  periodo: number | null;
  optativa: boolean;
  prereqNomes: string[];
}

function validarListaMaterias(
  lista: unknown,
  contexto: string,
  periodoNumero: number | null,
  optativa: boolean,
  erros: string[],
  rascunhos: ItemRascunho[],
  nomesVistos: Map<string, string>,
  gerarProximoId: () => string,
) {
  if (!Array.isArray(lista)) {
    erros.push(`${contexto}: "materias" deve ser uma lista.`);
    return;
  }

  for (let idx = 0; idx < lista.length; idx++) {
    const entrada = lista[idx];
    const ref = `${contexto}, item #${idx + 1}`;
    if (!ehObjetoPlano(entrada)) {
      erros.push(`${ref}: cada matéria deve ser um objeto com "nome" e "ch".`);
      continue;
    }

    const nomeBruto = entrada.nome;
    if (typeof nomeBruto !== 'string' || !nomeBruto.trim()) {
      erros.push(`${ref}: campo "nome" é obrigatório e deve ser texto não vazio.`);
      continue;
    }
    const nome = nomeBruto.trim();
    const chaveNome = normalizarNomeMateria(nome);

    if (nomesVistos.has(chaveNome)) {
      erros.push(`Matéria duplicada na matriz: "${nome}".`);
      continue;
    }

    const ch = entrada.ch;
    if (typeof ch !== 'number' || !Number.isFinite(ch) || ch <= 0) {
      erros.push(`Matéria "${nome}": campo "ch" (carga horária) deve ser um número maior que zero.`);
      continue;
    }

    const prereqNomes: string[] = [];
    if (entrada.prereq !== undefined) {
      if (!Array.isArray(entrada.prereq)) {
        erros.push(`Matéria "${nome}": campo "prereq" deve ser uma lista de nomes.`);
        continue;
      }
      let prereqValido = true;
      for (const p of entrada.prereq) {
        if (typeof p !== 'string' || !p.trim()) {
          erros.push(`Matéria "${nome}": cada item de "prereq" deve ser texto não vazio.`);
          prereqValido = false;
          break;
        }
        prereqNomes.push(p.trim());
      }
      if (!prereqValido) continue;
    }

    nomesVistos.set(chaveNome, nome);
    rascunhos.push({
      id: gerarProximoId(),
      nome,
      chaveNome,
      cargaHoraria: ch,
      periodo: periodoNumero,
      optativa,
      prereqNomes,
    });
  }
}

function detectarCiclosPreRequisitos(itens: ItemMatriz[]): string[] {
  const itemPorId = new Map<string, ItemMatriz>();
  for (const item of itens) {
    itemPorId.set(item.id, item);
  }

  // 0 = não visitado, 1 = visitando (na pilha), 2 = concluído
  const estado = new Map<string, 0 | 1 | 2>();
  const caminho: string[] = [];
  const errosCiclo: string[] = [];
  const ciclosRegistrados = new Set<string>();

  function dfs(id: string) {
    estado.set(id, 1);
    caminho.push(id);

    const item = itemPorId.get(id);
    if (item) {
      for (const prereqId of item.preRequisitos) {
        const est = estado.get(prereqId) ?? 0;
        if (est === 1) {
          const inicio = caminho.indexOf(prereqId);
          const cicloIds = [...caminho.slice(inicio), prereqId];
          const chaveCanon = [...cicloIds].sort().join('|');
          if (!ciclosRegistrados.has(chaveCanon)) {
            ciclosRegistrados.add(chaveCanon);
            const nomes = cicloIds.map((cid) => itemPorId.get(cid)?.nome ?? cid);
            errosCiclo.push(`Ciclo de pré-requisitos detectado envolvendo: ${nomes.join(' → ')}.`);
          }
        } else if (est === 0) {
          dfs(prereqId);
        }
      }
    }

    caminho.pop();
    estado.set(id, 2);
  }

  for (const item of itens) {
    if ((estado.get(item.id) ?? 0) === 0) {
      dfs(item.id);
    }
  }

  return errosCiclo;
}

export function analisarJsonMatrizCurricular(
  entrada: string | unknown,
  materiasExistentes: Materia[] = [],
  agoraIso: string = new Date().toISOString(),
): ResultadoParseMatrizJson {
  let payload: unknown = entrada;

  if (typeof entrada === 'string') {
    const texto = removerCercasMarkdown(entrada);
    if (!texto) {
      return {
        valido: false,
        erros: ['Cole o JSON gerado pela IA ou envie um arquivo .json.'],
      };
    }
    try {
      payload = JSON.parse(texto);
    } catch {
      return {
        valido: false,
        erros: ['JSON malformado. Verifique chaves, vírgulas e aspas.'],
      };
    }
  }

  if (!ehObjetoPlano(payload)) {
    return {
      valido: false,
      erros: ['O JSON da matriz deve ser um objeto contendo "periodos".'],
    };
  }

  const erros: string[] = [];

  let cursoNome: string | undefined;
  if (payload.curso !== undefined) {
    if (typeof payload.curso !== 'string') {
      erros.push('Campo "curso" deve ser texto.');
    } else if (payload.curso.trim()) {
      cursoNome = payload.curso.trim();
    }
  }

  let cargaHorariaTotal: number | undefined;
  if (payload.cargaHorariaTotal !== undefined) {
    if (
      typeof payload.cargaHorariaTotal !== 'number' ||
      !Number.isFinite(payload.cargaHorariaTotal) ||
      payload.cargaHorariaTotal <= 0
    ) {
      erros.push('Campo "cargaHorariaTotal" deve ser um número maior que zero.');
    } else {
      cargaHorariaTotal = payload.cargaHorariaTotal;
    }
  }

  let metaHorasComplementares: number | undefined;
  if (payload.metaHorasComplementares !== undefined) {
    if (
      typeof payload.metaHorasComplementares !== 'number' ||
      !Number.isFinite(payload.metaHorasComplementares) ||
      payload.metaHorasComplementares < 0
    ) {
      erros.push('Campo "metaHorasComplementares" deve ser um número maior ou igual a zero.');
    } else {
      metaHorasComplementares = payload.metaHorasComplementares;
    }
  }

  if (!Array.isArray(payload.periodos)) {
    erros.push('Campo obrigatório "periodos" ausente ou inválido (deve ser uma lista).');
    return { valido: false, erros };
  }

  const periodos: PeriodoMatriz[] = [];
  const periodosVistos = new Set<number>();
  const rascunhos: ItemRascunho[] = [];
  const nomesVistos = new Map<string, string>();
  let seqItem = 0;
  const gerarProximoId = () => {
    seqItem += 1;
    return `item_imp_${seqItem}`;
  };

  for (let i = 0; i < payload.periodos.length; i++) {
    const periodoBruto = payload.periodos[i];
    const refPeriodo = `Período #${i + 1}`;
    if (!ehObjetoPlano(periodoBruto)) {
      erros.push(`${refPeriodo}: deve ser um objeto com "numero" e "materias".`);
      continue;
    }

    const numero = periodoBruto.numero;
    if (typeof numero !== 'number' || !Number.isInteger(numero) || numero < 1) {
      erros.push(`${refPeriodo}: "numero" deve ser um inteiro positivo (1, 2, 3...).`);
      continue;
    }

    if (periodosVistos.has(numero)) {
      erros.push(`Período duplicado: ${numero}º período.`);
      continue;
    }
    periodosVistos.add(numero);

    let nomePeriodo: string | undefined;
    if (periodoBruto.nome !== undefined) {
      if (typeof periodoBruto.nome !== 'string') {
        erros.push(`${numero}º período: "nome" deve ser texto.`);
      } else if (periodoBruto.nome.trim()) {
        nomePeriodo = periodoBruto.nome.trim();
      }
    }

    periodos.push(nomePeriodo ? { numero, nome: nomePeriodo } : { numero });

    validarListaMaterias(
      periodoBruto.materias,
      `${numero}º período`,
      numero,
      false,
      erros,
      rascunhos,
      nomesVistos,
      gerarProximoId,
    );
  }

  if (payload.optativas !== undefined) {
    if (!Array.isArray(payload.optativas)) {
      erros.push('Campo opcional "optativas" deve ser uma lista de matérias.');
    } else {
      validarListaMaterias(
        payload.optativas,
        'Optativas',
        null,
        true,
        erros,
        rascunhos,
        nomesVistos,
        gerarProximoId,
      );
    }
  }

  if (erros.length === 0 && rascunhos.length === 0) {
    erros.push('Informe ao menos uma matéria em "periodos" ou "optativas".');
  }

  if (erros.length > 0) {
    return { valido: false, erros };
  }

  // Resolução de pré-requisitos por nome normalizado
  const idPorChaveNome = new Map<string, string>();
  for (const rascunho of rascunhos) {
    idPorChaveNome.set(rascunho.chaveNome, rascunho.id);
  }

  const itens: ItemMatriz[] = [];
  for (const rascunho of rascunhos) {
    const prereqIdsUnicos: string[] = [];
    const prereqVistos = new Set<string>();

    for (const prereqNome of rascunho.prereqNomes) {
      const chavePrereq = normalizarNomeMateria(prereqNome);
      const prereqId = idPorChaveNome.get(chavePrereq);

      if (!prereqId) {
        erros.push(
          `Pré-requisito desconhecido em "${rascunho.nome}": "${prereqNome}" não foi encontrada na matriz.`,
        );
        continue;
      }
      if (prereqId === rascunho.id) {
        erros.push(
          `Pré-requisito circular: "${rascunho.nome}" não pode depender de si mesma.`,
        );
        continue;
      }
      if (!prereqVistos.has(prereqId)) {
        prereqVistos.add(prereqId);
        prereqIdsUnicos.push(prereqId);
      }
    }

    itens.push({
      id: rascunho.id,
      nome: rascunho.nome,
      cargaHoraria: rascunho.cargaHoraria,
      periodo: rascunho.periodo,
      optativa: rascunho.optativa,
      preRequisitos: prereqIdsUnicos,
      planejada: false,
    });
  }

  if (erros.length === 0) {
    erros.push(...detectarCiclosPreRequisitos(itens));
  }

  if (erros.length > 0) {
    return { valido: false, erros };
  }

  const periodosOrdenados = [...periodos].sort((a, b) => a.numero - b.numero);
  const matriz: MatrizCurricular = {
    origem: 'importada',
    periodos: periodosOrdenados,
    itens,
    atualizadaEm: agoraIso,
  };

  let materiasVinculadasHistorico = 0;
  const chavesSemCorrespondencia = new Set<string>();
  for (const materia of materiasExistentes) {
    const chave = normalizarNomeMateria(materia.nome);
    if (idPorChaveNome.has(chave)) {
      materiasVinculadasHistorico += 1;
    } else if (chave) {
      chavesSemCorrespondencia.add(chave);
    }
  }

  const totalOptativas = itens.filter((i) => i.optativa).length;
  const totalPreRequisitos = itens.reduce((acc, i) => acc + i.preRequisitos.length, 0);

  return {
    valido: true,
    erros: [],
    matriz,
    ...(cargaHorariaTotal !== undefined || metaHorasComplementares !== undefined
      ? {
          cursoMetadados: {
            ...(cargaHorariaTotal !== undefined ? { cargaHorariaTotal } : {}),
            ...(metaHorasComplementares !== undefined ? { metaHorasComplementares } : {}),
          },
        }
      : {}),
    preview: {
      ...(cursoNome ? { cursoNome } : {}),
      ...(cargaHorariaTotal !== undefined ? { cargaHorariaTotal } : {}),
      ...(metaHorasComplementares !== undefined ? { metaHorasComplementares } : {}),
      totalMaterias: itens.length,
      totalPeriodos: periodosOrdenados.length,
      totalOptativas,
      totalPreRequisitos,
      materiasVinculadasHistorico,
      materiasHistoricoComoOptativas: chavesSemCorrespondencia.size,
    },
  };
}

export function aplicarMatrizImportadaComRevinculacao(
  matrizImportada: MatrizCurricular,
  materiasExistentes: Materia[],
  agoraIso: string = new Date().toISOString(),
): ResultadoAplicacaoMatrizImportada {
  const itensFinais: ItemMatriz[] = matrizImportada.itens.map((item) => ({
    ...item,
    preRequisitos: [...item.preRequisitos],
  }));

  const itemPorChaveNome = new Map<string, ItemMatriz>();
  for (const item of itensFinais) {
    itemPorChaveNome.set(normalizarNomeMateria(item.nome), item);
  }

  let materiasVinculadas = 0;
  let optativasPreservadas = 0;
  let seqOptativa = 0;
  const chavesPreservadas = new Set<string>();

  const materiasAtualizadas: Materia[] = materiasExistentes.map((materia) => {
    const chave = normalizarNomeMateria(materia.nome);
    const existente = itemPorChaveNome.get(chave);
    if (existente) {
      if (!chavesPreservadas.has(chave)) {
        materiasVinculadas += 1;
      }
      return {
        ...materia,
        itemMatrizId: existente.id,
      };
    }

    seqOptativa += 1;
    const novaOptativa: ItemMatriz = {
      id: `item_hist_opt_${seqOptativa}`,
      nome: materia.nome.trim(),
      cargaHoraria: materia.cargaHoraria,
      periodo: null,
      optativa: true,
      preRequisitos: [],
      planejada: false,
    };
    itensFinais.push(novaOptativa);
    itemPorChaveNome.set(chave, novaOptativa);
    chavesPreservadas.add(chave);
    optativasPreservadas += 1;

    return {
      ...materia,
      itemMatrizId: novaOptativa.id,
    };
  });

  return {
    matrizCurricular: {
      origem: 'importada',
      periodos: [...matrizImportada.periodos].sort((a, b) => a.numero - b.numero),
      itens: itensFinais,
      atualizadaEm: agoraIso,
    },
    materias: materiasAtualizadas,
    materiasVinculadas,
    optativasPreservadas,
  };
}

export function serializarMatrizParaExportacao(
  matriz: MatrizCurricular,
  curso: Curso | null,
): MatrizCurricularExportJson {
  const nomePorItemId = new Map<string, string>();
  for (const item of matriz.itens) {
    nomePorItemId.set(item.id, item.nome);
  }

  function mapearItem(item: ItemMatriz): MateriaMatrizJson {
    const prereq = item.preRequisitos
      .map((id) => nomePorItemId.get(id))
      .filter((nome): nome is string => Boolean(nome));
    return {
      nome: item.nome,
      ch: item.cargaHoraria,
      prereq,
    };
  }

  const periodosOrdenados = [...matriz.periodos].sort((a, b) => a.numero - b.numero);
  const periodos: PeriodoMatrizJson[] = periodosOrdenados.map((periodo) => {
    const materiasDoPeriodo = matriz.itens
      .filter((item) => !item.optativa && item.periodo === periodo.numero)
      .map(mapearItem);

    return {
      numero: periodo.numero,
      ...(periodo.nome?.trim() ? { nome: periodo.nome.trim() } : {}),
      materias: materiasDoPeriodo,
    };
  });

  const optativas = matriz.itens
    .filter((item) => item.optativa || item.periodo === null)
    .map(mapearItem);

  return {
    ...(curso?.nome?.trim() ? { curso: curso.nome.trim() } : {}),
    ...(curso && Number.isFinite(curso.cargaHorariaTotal) && curso.cargaHorariaTotal > 0
      ? { cargaHorariaTotal: curso.cargaHorariaTotal }
      : {}),
    ...(curso &&
    Number.isFinite(curso.metaHorasComplementares) &&
    curso.metaHorasComplementares >= 0
      ? { metaHorasComplementares: curso.metaHorasComplementares }
      : {}),
    periodos,
    ...(optativas.length > 0 ? { optativas } : {}),
  };
}
