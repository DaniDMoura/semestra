import { Encontro, Falta, Materia, SituacaoMateria } from './types';

export interface ResumoFaltas {
  limiteHoras: number;
  horasFaltadas: number;
  horasRestantes: number;
  encontrosRestantes: number;
  percentualConsumido: number;
  estourado: boolean;
}

export interface AulaComEncontro {
  materia: Materia;
  encontro: Encontro;
  localExibicao: string;
}

const SITUACOES_IMUTAVEIS_POR_FALTA: ReadonlySet<SituacaoMateria> = new Set([
  'Trancado',
  'Dispensado',
]);

export function calcularResumoFaltas(materia: Materia): ResumoFaltas {
  const limiteHoras = (materia.cargaHoraria * materia.limiteFaltasPercentual) / 100;
  const horasFaltadas = materia.faltas.reduce((acc, falta) => acc + falta.horas, 0);
  const horasRestantes = Math.max(0, limiteHoras - horasFaltadas);
  const estourado = horasFaltadas > limiteHoras;
  const percentualConsumido =
    limiteHoras > 0
      ? Math.round((horasFaltadas / limiteHoras) * 100)
      : horasFaltadas > 0
        ? 100
        : 0;

  const duracaoReferencia =
    materia.encontros.length > 0
      ? Math.min(...materia.encontros.map((e) => e.duracaoHoras))
      : 2;

  const encontrosRestantes =
    duracaoReferencia > 0 ? Math.floor(horasRestantes / duracaoReferencia) : 0;

  return {
    limiteHoras,
    horasFaltadas,
    horasRestantes,
    encontrosRestantes,
    percentualConsumido,
    estourado,
  };
}

export function resolverSituacaoComFaltas(materia: Materia): SituacaoMateria {
  if (SITUACOES_IMUTAVEIS_POR_FALTA.has(materia.situacao)) {
    return materia.situacao;
  }

  const { estourado } = calcularResumoFaltas(materia);
  if (estourado) {
    return 'Reprovado por falta';
  }

  if (materia.situacao === 'Reprovado por falta') {
    return 'Em curso';
  }

  return materia.situacao;
}

export function formatarDataIsoLocal(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function encontroJaRegistradoNaData(
  materia: Materia,
  encontroId: string,
  dataIso: string,
): Falta | undefined {
  return materia.faltas.find(
    (falta) => falta.data === dataIso && falta.encontroId === encontroId,
  );
}

export function obterEncontrosPendentesNoDia<T extends AulaComEncontro>(
  aulasDeHoje: T[],
  dataIso: string,
): T[] {
  return aulasDeHoje.filter(
    (aula) => !encontroJaRegistradoNaData(aula.materia, aula.encontro.id, dataIso),
  );
}

export function ordenarFaltasRecentes(faltas: Falta[]): Falta[] {
  return [...faltas].sort((a, b) => {
    const cmpData = b.data.localeCompare(a.data);
    if (cmpData !== 0) return cmpData;
    return b.id.localeCompare(a.id);
  });
}
