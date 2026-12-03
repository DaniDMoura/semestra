import { calcularResumoFaltas } from './faltas';
import { formatarDataDDMM, formatarHoras, formatarNotaPtBr } from './formatters';
import { calcularMediaFinalMateria } from './notas';
import { IconeMateria, Materia, REGRAS_APROVACAO_PADRAO, RegrasAprovacao } from './types';

export type SeveridadeAlerta = 'error' | 'warning';

export type TipoAlertaFoco =
  | 'faltas_estouradas'
  | 'faltas_criticas'
  | 'media_reprovacao'
  | 'media_vs'
  | 'avaliacao_proxima';

export type AbaDestinoAlerta = 'faltas' | 'notas';

export interface AlertaFoco {
  id: string;
  materiaId: string;
  materiaNome: string;
  materiaIcone: IconeMateria;
  tipo: TipoAlertaFoco;
  severidade: SeveridadeAlerta;
  prioridade: number;
  abaDestino: AbaDestinoAlerta;
  titulo: string;
  descricao: string;
}

interface AlertaInterno extends AlertaFoco {
  desempate: number;
}

const MS_POR_DIA = 86_400_000;
const JANELA_DIAS_AVALIACAO = 7;

function inicioDiaLocal(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

function parseIsoLocal(isoDate: string): Date | null {
  const partes = isoDate.split('-').map(Number);
  if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [ano, mes, dia] = partes;
  return new Date(ano, mes - 1, dia);
}

function calcularDiasAte(isoDate: string, hojeInicio: Date): number | null {
  const alvo = parseIsoLocal(isoDate);
  if (!alvo) return null;
  return Math.round((alvo.getTime() - hojeInicio.getTime()) / MS_POR_DIA);
}

function formatarPrazoDias(diasRestantes: number, dataIso: string): string {
  const dataCurta = formatarDataDDMM(dataIso);
  if (diasRestantes === 0) return `hoje (${dataCurta})`;
  if (diasRestantes === 1) return `amanhã (${dataCurta})`;
  return `em ${diasRestantes} dias (${dataCurta})`;
}

export function gerarAlertasOndeFocar(
  materias: Materia[],
  semestreAtivoId: string | null | undefined,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
  referencia: Date = new Date(),
): AlertaFoco[] {
  if (!semestreAtivoId) return [];

  const hojeInicio = inicioDiaLocal(referencia);
  const alertas: AlertaInterno[] = [];

  for (const materia of materias) {
    if (materia.semestreId !== semestreAtivoId) continue;
    if (materia.situacao === 'Trancado' || materia.situacao === 'Dispensado') continue;

    // 1. Gatilho de Faltas
    const resumoFaltas = calcularResumoFaltas(materia);
    if (resumoFaltas.estourado || materia.situacao === 'Reprovado por falta') {
      alertas.push({
        id: `alerta_falta_${materia.id}`,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        tipo: 'faltas_estouradas',
        severidade: 'error',
        prioridade: 100,
        desempate: -resumoFaltas.percentualConsumido,
        abaDestino: 'faltas',
        titulo: 'Reprovado por falta',
        descricao: `Reprovado por falta · ${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} (${resumoFaltas.percentualConsumido}%)`,
      });
    } else if (
      resumoFaltas.limiteHoras > 0 &&
      (resumoFaltas.encontrosRestantes <= 1 || resumoFaltas.percentualConsumido >= 75)
    ) {
      const textoSaldo =
        resumoFaltas.encontrosRestantes === 0
          ? 'Sem saldo de encontros para faltar'
          : `Resta ${resumoFaltas.encontrosRestantes} ${resumoFaltas.encontrosRestantes === 1 ? 'encontro' : 'encontros'} (${formatarHoras(resumoFaltas.horasRestantes)})`;
      alertas.push({
        id: `alerta_falta_${materia.id}`,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        tipo: 'faltas_criticas',
        severidade: 'warning',
        prioridade: 70,
        desempate: resumoFaltas.encontrosRestantes * 1000 - resumoFaltas.percentualConsumido,
        abaDestino: 'faltas',
        titulo: 'Faltas no limite',
        descricao: `${textoSaldo} · ${resumoFaltas.percentualConsumido}% do limite usado`,
      });
    }

    // 2. Gatilho de Média parcial (zona de VS ou reprovação)
    const jaAprovada =
      materia.situacao === 'Aprovado' || materia.situacao === 'Aprovado via VS';
    if (!jaAprovada) {
      const media = calcularMediaFinalMateria(materia, regras);
      if (
        (media !== null && media < regras.faixaVsMin) ||
        materia.situacao === 'Reprovado por nota'
      ) {
        const mediaTexto =
          media !== null ? `Média ${formatarNotaPtBr(media)}` : 'Reprovado por nota';
        alertas.push({
          id: `alerta_nota_${materia.id}`,
          materiaId: materia.id,
          materiaNome: materia.nome,
          materiaIcone: materia.icone,
          tipo: 'media_reprovacao',
          severidade: 'error',
          prioridade: 90,
          desempate: media ?? 0,
          abaDestino: 'notas',
          titulo: 'Média em zona de reprovação',
          descricao: `${mediaTexto} · Zona de reprovação (abaixo de ${formatarNotaPtBr(regras.faixaVsMin)})`,
        });
      } else if (media !== null && media < regras.mediaDireta) {
        alertas.push({
          id: `alerta_nota_${materia.id}`,
          materiaId: materia.id,
          materiaNome: materia.nome,
          materiaIcone: materia.icone,
          tipo: 'media_vs',
          severidade: 'warning',
          prioridade: 60,
          desempate: media,
          abaDestino: 'notas',
          titulo: 'Média na zona de VS',
          descricao: `Média ${formatarNotaPtBr(media)} · Zona de VS (abaixo de ${formatarNotaPtBr(regras.mediaDireta)})`,
        });
      }
    }

    // 3. Gatilho de Avaliação ou Trabalho nos próximos 7 dias (pendentes)
    for (const avaliacao of materia.avaliacoes) {
      const substituidaPorVR = materia.vr?.avaliacaoSubstituidaId === avaliacao.id;
      if (substituidaPorVR) continue;
      if (avaliacao.nota !== undefined && avaliacao.nota !== null) continue;
      if (!avaliacao.data) continue;

      const diasRestantes = calcularDiasAte(avaliacao.data, hojeInicio);
      if (diasRestantes === null || diasRestantes < 0 || diasRestantes > JANELA_DIAS_AVALIACAO) {
        continue;
      }

      alertas.push({
        id: `alerta_av_${materia.id}_${avaliacao.id}`,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        tipo: 'avaliacao_proxima',
        severidade: 'warning',
        prioridade: 40,
        desempate: diasRestantes,
        abaDestino: 'notas',
        titulo: `${avaliacao.titulo} se aproximando`,
        descricao: `Avaliação ${avaliacao.titulo} ${formatarPrazoDias(diasRestantes, avaliacao.data)}`,
      });
    }

    if (materia.vr && materia.vr.nota == null && materia.vr.data) {
      const diasRestantes = calcularDiasAte(materia.vr.data, hojeInicio);
      if (diasRestantes !== null && diasRestantes >= 0 && diasRestantes <= JANELA_DIAS_AVALIACAO) {
        alertas.push({
          id: `alerta_vr_${materia.id}`,
          materiaId: materia.id,
          materiaNome: materia.nome,
          materiaIcone: materia.icone,
          tipo: 'avaliacao_proxima',
          severidade: 'warning',
          prioridade: 40,
          desempate: diasRestantes,
          abaDestino: 'notas',
          titulo: 'VR se aproximando',
          descricao: `VR ${formatarPrazoDias(diasRestantes, materia.vr.data)}`,
        });
      }
    }

    for (const trabalho of materia.trabalhos) {
      if (trabalho.nota !== undefined && trabalho.nota !== null) continue;
      if (!trabalho.data) continue;

      const diasRestantes = calcularDiasAte(trabalho.data, hojeInicio);
      if (diasRestantes === null || diasRestantes < 0 || diasRestantes > JANELA_DIAS_AVALIACAO) {
        continue;
      }

      alertas.push({
        id: `alerta_trab_${materia.id}_${trabalho.id}`,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        tipo: 'avaliacao_proxima',
        severidade: 'warning',
        prioridade: 40,
        desempate: diasRestantes,
        abaDestino: 'notas',
        titulo: `${trabalho.titulo} se aproximando`,
        descricao: `Trabalho ${trabalho.titulo} ${formatarPrazoDias(diasRestantes, trabalho.data)}`,
      });
    }
  }

  return alertas
    .sort((a, b) => {
      if (b.prioridade !== a.prioridade) return b.prioridade - a.prioridade;
      if (a.desempate !== b.desempate) return a.desempate - b.desempate;
      const cmpMateria = a.materiaNome.localeCompare(b.materiaNome, 'pt-BR');
      if (cmpMateria !== 0) return cmpMateria;
      return a.titulo.localeCompare(b.titulo, 'pt-BR');
    })
    .map(({ desempate: _desempate, ...alerta }) => alerta);
}
