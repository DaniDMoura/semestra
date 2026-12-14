export const APP_TITLE = 'Semestra';
export const APP_TITLE_TEMPLATE = `${APP_TITLE} - %s`;

export const ROUTE_TITLES = {
  grade: 'Grade & Agenda',
  curso: 'Curso',
  importarMatriz: 'Importar Matriz',
  historico: 'Histórico',
  ajustes: 'Ajustes',
  novaMateria: 'Nova Matéria',
  detalheMateria: 'Matéria',
  editarMateria: 'Editar Matéria',
  fecharSemestre: 'Fechar Semestre',
} as const;

const STATIC_ROUTE_TITLES: Record<string, string> = {
  '/grade': ROUTE_TITLES.grade,
  '/curso': ROUTE_TITLES.curso,
  '/curso/importar': ROUTE_TITLES.importarMatriz,
  '/historico': ROUTE_TITLES.historico,
  '/ajustes': ROUTE_TITLES.ajustes,
  '/materias/nova': ROUTE_TITLES.novaMateria,
  '/semestres/fechar': ROUTE_TITLES.fecharSemestre,
};

function normalizarPathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function decodificarSegmentoSeguro(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

function formatPageTitle(subtitulo?: string | null): string {
  const limpo = subtitulo?.trim();
  return limpo ? `${APP_TITLE} - ${limpo}` : APP_TITLE;
}

export interface ResolveDocumentTitleOptions {
  onboardingConcluido?: boolean;
  materias?: ReadonlyArray<{ id: string; nome: string }>;
}

export function resolveDocumentTitle(
  pathname: string,
  options?: ResolveDocumentTitleOptions,
): string {
  if (options?.onboardingConcluido === false) {
    return APP_TITLE;
  }

  const rota = normalizarPathname(pathname);
  const subtituloEstatico = STATIC_ROUTE_TITLES[rota];
  if (subtituloEstatico) {
    return formatPageTitle(subtituloEstatico);
  }

  if (/^\/materias\/[^/]+\/editar$/.test(rota)) {
    return formatPageTitle(ROUTE_TITLES.editarMateria);
  }

  const detalheMateriaMatch = /^\/materias\/([^/]+)$/.exec(rota);
  if (detalheMateriaMatch) {
    const materiaId = decodificarSegmentoSeguro(detalheMateriaMatch[1]);
    const materia = options?.materias?.find((m) => m.id === materiaId);
    const nomeMateria = materia?.nome.trim();
    return formatPageTitle(nomeMateria || ROUTE_TITLES.detalheMateria);
  }

  return APP_TITLE;
}
