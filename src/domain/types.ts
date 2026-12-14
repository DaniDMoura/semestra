export type TemaPreferencia = 'light' | 'dark';

export type SituacaoMateria =
  | 'Em curso'
  | 'Em VS'
  | 'Aprovado'
  | 'Aprovado via VS'
  | 'Dispensado'
  | 'Reprovado por nota'
  | 'Reprovado por falta'
  | 'Trancado';

export type SituacaoHistorico =
  | 'Aprovado'
  | 'Aprovado via VS'
  | 'Dispensado'
  | 'Reprovado por nota'
  | 'Reprovado por falta'
  | 'Trancado';

export const SITUACOES_HISTORICO: SituacaoHistorico[] = [
  'Aprovado',
  'Aprovado via VS',
  'Dispensado',
  'Reprovado por nota',
  'Reprovado por falta',
  'Trancado',
];

export const SITUACOES_QUE_SOMAM_HORAS: ReadonlySet<SituacaoMateria> = new Set([
  'Aprovado',
  'Aprovado via VS',
  'Dispensado',
]);

export const SITUACOES_QUE_ENTRAM_NO_CR: ReadonlySet<SituacaoMateria> = new Set([
  'Aprovado',
  'Aprovado via VS',
  'Reprovado por nota',
  'Reprovado por falta',
]);

export type ModoMedia = 'simples' | 'ponderada';

export type IconeMateria =
  | 'account_tree'
  | 'database'
  | 'functions'
  | 'assignment'
  | 'lan'
  | 'code'
  | 'science'
  | 'psychology'
  | 'terminal'
  | 'memory'
  | 'security'
  | 'cloud'
  | 'calculate'
  | 'menu_book'
  | 'bug_report'
  | 'design_services';

export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6; // 1 = Segunda .. 6 = Sábado

export interface RegrasAprovacao {
  mediaDireta: number;
  faixaVsMin: number;
  notaMinimaVs: number;
}

export type CategoriaAtividadeComplementar =
  | 'Extensão'
  | 'Pesquisa'
  | 'Ensino'
  | 'Evento'
  | 'Curso'
  | 'Estágio'
  | 'Outros';

export const CATEGORIAS_ATIVIDADE_COMPLEMENTAR: readonly CategoriaAtividadeComplementar[] = [
  'Extensão',
  'Pesquisa',
  'Ensino',
  'Evento',
  'Curso',
  'Estágio',
  'Outros',
];

export interface AtividadeComplementar {
  id: string;
  titulo: string;
  categoria: CategoriaAtividadeComplementar;
  horas: number;
  data?: string; // YYYY-MM-DD
  linkCertificado?: string;
  observacao?: string;
  criadoEm: string; // ISO string
}

export interface AtividadeComplementarInput {
  titulo: string;
  categoria: CategoriaAtividadeComplementar;
  horas: number;
  data?: string; // YYYY-MM-DD
  linkCertificado?: string;
  observacao?: string;
}

export type AtividadeComplementarUpdateInput = Partial<AtividadeComplementarInput>;

export type OrigemMatrizCurricular = 'auto' | 'importada' | 'manual';

export interface PeriodoMatriz {
  numero: number;
  nome?: string;
}

export interface ItemMatriz {
  id: string;
  nome: string;
  cargaHoraria: number;
  periodo: number | null; // 1..N para obrigatórias; null para optativas
  optativa: boolean;
  preRequisitos: string[]; // IDs de outros ItemMatriz
  planejada: boolean;
  semestrePlanejado?: string; // ex.: "2027.1"
}

export interface MatrizCurricular {
  origem: OrigemMatrizCurricular;
  periodos: PeriodoMatriz[];
  itens: ItemMatriz[];
  atualizadaEm: string; // ISO string
}

export interface PeriodoMatrizInput {
  numero?: number;
  nome?: string;
}

export interface ItemMatrizInput {
  nome: string;
  cargaHoraria: number;
  periodo: number | null;
  optativa: boolean;
  preRequisitos?: string[];
}

export interface ItemMatrizUpdateInput {
  nome?: string;
  cargaHoraria?: number;
  periodo?: number | null;
  optativa?: boolean;
  preRequisitos?: string[];
}

export type ModoConclusaoRetroativa = 'dispensado' | 'cursada';

export interface MarcarItemMatrizConcluidoInput {
  modo: ModoConclusaoRetroativa;
  notaFinal?: number | null;
  semestreNome?: string;
}

export interface Curso {
  faculdade: string;
  nome: string;
  cargaHorariaTotal: number;
  metaHorasComplementares: number;
  inicioCurso?: string; // YYYY-MM-DD
  previsaoTermino?: string; // YYYY-MM-DD
  limiteFaltasPercentual: number;
  regrasAprovacao: RegrasAprovacao;
}

export interface Preferencias {
  tema: TemaPreferencia;
  onboardingConcluido: boolean;
}

export interface Semestre {
  id: string;
  nome: string; // ex.: "2026.2"
  dataInicio: string; // YYYY-MM-DD
  dataFim: string; // YYYY-MM-DD
  ativo: boolean;
  arquivado: boolean;
  criadoEm: string; // ISO string
}

export interface Encontro {
  id: string;
  diaSemana: DiaSemana;
  horarioInicio: string; // HH:mm
  duracaoHoras: number; // 2, 4, 6, 8...
  local?: string;
}

export interface Avaliacao {
  id: string;
  titulo: string; // ex.: "P1", "P2"
  data?: string; // YYYY-MM-DD
  peso?: number; // usado quando modoMedia === 'ponderada'
  notaMax: number; // padrão 10
  nota?: number | null;
  faltou?: boolean;
}

export interface Trabalho {
  id: string;
  titulo: string;
  data?: string; // YYYY-MM-DD
  avaliacaoVinculadaId?: string | null; // se definido, soma na Avaliação principal
  peso?: number; // se independente em modo ponderado
  notaMax: number;
  nota?: number | null;
}

export interface RegistroVR {
  avaliacaoSubstituidaId: string;
  nota: number | null;
  data?: string;
}

export interface RegistroVS {
  nota: number | null;
  data?: string;
}

export interface Falta {
  id: string;
  data: string; // YYYY-MM-DD
  horas: number;
  encontroId?: string;
  observacao?: string;
}

export interface Tarefa {
  id: string;
  titulo: string;
  data?: string; // YYYY-MM-DD
  concluida: boolean;
}

export interface Materia {
  id: string;
  semestreId: string;
  itemMatrizId?: string | null;
  nome: string;
  icone: IconeMateria;
  cargaHoraria: number;
  limiteFaltasPercentual: number;
  modoMedia: ModoMedia;
  professor?: string;
  sala?: string;
  linkRapido?: string;
  situacao: SituacaoMateria;
  notaFinal?: number | null;
  encontros: Encontro[];
  avaliacoes: Avaliacao[];
  trabalhos: Trabalho[];
  vr?: RegistroVR | null;
  vs?: RegistroVS | null;
  faltas: Falta[];
  tarefas: Tarefa[];
}

export interface SemestraState {
  curso: Curso | null;
  preferencias: Preferencias;
  semestres: Semestre[];
  materias: Materia[];
  matrizCurricular: MatrizCurricular | null;
  atividadesComplementares: AtividadeComplementar[];
}

export interface SemestraBackup {
  schemaVersion: 2;
  exportedAt: string;
  data: SemestraState;
}

export interface OnboardingInput {
  faculdade: string;
  nomeCurso: string;
  cargaHorariaTotal?: number;
  metaHorasComplementares?: number;
  limiteFaltasPercentual?: number;
  regrasAprovacao?: Partial<RegrasAprovacao>;
  semestreNome: string;
  semestreInicio?: string;
  semestreFim?: string;
  matrizCurricularJson?: string;
  itensMatrizMatriculadosIds?: string[];
  itensMatrizDispensadosIds?: string[];
}

export interface NovoSemestreInput {
  nome: string;
  dataInicio: string;
  dataFim: string;
  ativar?: boolean;
  itensMatrizPlanejadosIds?: string[];
}

export interface PlanejamentoItemMatrizInput {
  planejada: boolean;
  semestrePlanejado?: string | null;
}

export interface SemestreUpdateInput {
  nome: string;
  dataInicio: string;
  dataFim: string;
}

export interface CursoUpdateInput {
  faculdade: string;
  nome: string;
  cargaHorariaTotal: number;
  metaHorasComplementares?: number;
  inicioCurso?: string;
  previsaoTermino?: string;
  limiteFaltasPercentual: number;
  regrasAprovacao: RegrasAprovacao;
}

export interface EncontroInput {
  id?: string;
  diaSemana: DiaSemana;
  horarioInicio: string;
  duracaoHoras: number;
  local?: string;
}

export interface MateriaInput {
  semestreId: string;
  itemMatrizId?: string | null;
  nome: string;
  icone: IconeMateria;
  cargaHoraria: number;
  limiteFaltasPercentual: number;
  modoMedia: ModoMedia;
  professor?: string;
  sala?: string;
  linkRapido?: string;
  encontros: EncontroInput[];
}

export type MateriaUpdateInput = Partial<Omit<MateriaInput, 'semestreId'>>;

export interface TarefaInput {
  titulo: string;
  data?: string; // YYYY-MM-DD
}

export interface AvaliacaoInput {
  titulo: string;
  data?: string;
  peso?: number;
  notaMax?: number;
  nota?: number | null;
}

export interface TrabalhoInput {
  titulo: string;
  data?: string;
  avaliacaoVinculadaId?: string | null;
  peso?: number;
  notaMax?: number;
  nota?: number | null;
}

export interface FaltaInput {
  data: string; // YYYY-MM-DD
  horas: number;
  encontroId?: string;
  observacao?: string;
}

export interface FaltaUpdateInput {
  data?: string;
  horas?: number;
  encontroId?: string | null;
  observacao?: string;
}

export interface RegistroFaltaEmLoteItem {
  materiaId: string;
  falta: FaltaInput;
}

export interface ResultadoFaltaEmLote {
  materiaId: string;
  falta: Falta;
}

export interface HistoricoRapidoInput {
  nome: string;
  semestreNome: string;
  cargaHoraria: number;
  situacao: SituacaoHistorico;
  notaFinal: number | null;
  icone?: IconeMateria;
}

export interface AtualizarRegistroHistoricoInput {
  nome?: string;
  cargaHoraria?: number;
  situacao?: SituacaoHistorico;
  notaFinal?: number | null;
}

export interface FecharSemestreMateriaInput {
  materiaId: string;
  situacao: SituacaoHistorico;
  notaFinal: number | null;
}

export interface FecharSemestreInput {
  semestreId: string;
  materias: FecharSemestreMateriaInput[];
  proximoSemestre: {
    nome: string;
    dataInicio: string;
    dataFim: string;
  };
  itensMatrizPlanejadosIds?: string[];
}
export const ICONES_MATERIA: { id: IconeMateria; label: string }[] = [
  { id: 'account_tree', label: 'Estruturas / Grafos' },
  { id: 'database', label: 'Banco de Dados' },
  { id: 'functions', label: 'Matemática / Cálculo' },
  { id: 'assignment', label: 'Gestão / Projeto' },
  { id: 'lan', label: 'Redes / Sistemas' },
  { id: 'code', label: 'Programação' },
  { id: 'science', label: 'Laboratório / Ciência' },
  { id: 'psychology', label: 'Inteligência Artificial' },
  { id: 'terminal', label: 'Sistemas / Terminal' },
  { id: 'memory', label: 'Arquitetura / Hardware' },
  { id: 'security', label: 'Segurança' },
  { id: 'cloud', label: 'Nuvem / Infraestrutura' },
  { id: 'calculate', label: 'Estatística / Cálculo Numérico' },
  { id: 'menu_book', label: 'Teoria / Leitura' },
  { id: 'bug_report', label: 'Qualidade / Testes' },
  { id: 'design_services', label: 'Design / UX' },
];

export const REGRAS_APROVACAO_PADRAO: RegrasAprovacao = {
  mediaDireta: 6.0,
  faixaVsMin: 4.0,
  notaMinimaVs: 6.0,
};

export const PREFERENCIAS_PADRAO: Preferencias = {
  tema: 'dark',
  onboardingConcluido: false,
};

export function normalizarTemaPreferencia(
  valor: unknown,
  prefersLight?: boolean,
): TemaPreferencia {
  if (valor === 'light' || valor === 'dark') {
    return valor;
  }
  if (valor === 'system') {
    if (typeof prefersLight === 'boolean') {
      return prefersLight ? 'light' : 'dark';
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return 'dark';
  }
  return PREFERENCIAS_PADRAO.tema;
}
