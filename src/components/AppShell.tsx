'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSemestra } from '@/context/SemestraProvider';
import { obterItensPlanejadosMatriz } from '@/domain/matriz';
import { resolveDocumentTitle } from '@/lib/page-title';
import { MaterialIcon } from './MaterialIcon';
import { MatriculaPlanejadasBanner } from './MatriculaPlanejadasBanner';
import { NovidadesModal } from './NovidadesModal';
import { OnboardingView } from './OnboardingView';

interface NavItem {
  href: string;
  mobileLabel: string;
  desktopLabel: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', mobileLabel: 'início', desktopLabel: 'início', icon: 'home' },
  {
    href: '/grade',
    mobileLabel: 'grade',
    desktopLabel: 'grade & agenda',
    icon: 'calendar_view_week',
  },
  {
    href: '/curso',
    mobileLabel: 'curso',
    desktopLabel: 'curso',
    icon: 'account_tree',
  },
  {
    href: '/historico',
    mobileLabel: 'histórico',
    desktopLabel: 'histórico & cr',
    icon: 'school',
  },
];

const TOP_LEVEL_TITLES: Record<string, string> = {
  '/': 'resumo',
  '/grade': 'grade & agenda',
  '/curso': 'curso',
  '/historico': 'histórico & cr',
  '/ajustes': 'ajustes',
};

function isRotaFluxoDedicado(pathname: string): boolean {
  if (
    pathname === '/materias/nova' ||
    pathname === '/semestres/fechar' ||
    pathname === '/curso/importar'
  ) {
    return true;
  }
  return /^\/materias\/[^/]+\/editar\/?$/.test(pathname);
}

const DesktopHeaderSlotContext = createContext<HTMLDivElement | null>(null);

export function DesktopHeaderSlot({ children }: { children: React.ReactNode }) {
  const slotEl = useContext(DesktopHeaderSlotContext);
  if (!slotEl) {
    return null;
  }
  return createPortal(children, slotEl);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state, loading, semestreAtivo, criarSemestre, alternarSemestreAtivo } = useSemestra();
  const pathname = usePathname();
  const router = useRouter();

  const [headerSlotEl, setHeaderSlotEl] = useState<HTMLDivElement | null>(null);

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [semesterModalOpen, setSemesterModalOpen] = useState(false);
  const [criandoSemestre, setCriandoSemestre] = useState(false);

  const [novoSemestreNome, setNovoSemestreNome] = useState('');
  const [novoSemestreInicio, setNovoSemestreInicio] = useState('2027-03-01');
  const [novoSemestreFim, setNovoSemestreFim] = useState('2027-07-15');
  const [matricularPlanejadas, setMatricularPlanejadas] = useState(true);

  const itensPlanejados = useMemo(
    () => obterItensPlanejadosMatriz(state.matrizCurricular, state.materias),
    [state.matrizCurricular, state.materias],
  );

  useEffect(() => {
    if (loading) {
      return;
    }

    const expectedTitle = resolveDocumentTitle(pathname, {
      onboardingConcluido: state.preferencias.onboardingConcluido,
      materias: state.materias,
    });

    const syncTitle = () => {
      if (document.title !== expectedTitle) {
        document.title = expectedTitle;
      }
    };

    syncTitle();

    if (typeof MutationObserver === 'undefined' || !document.head) {
      return;
    }

    const observer = new MutationObserver(syncTitle);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, [loading, pathname, state.preferencias.onboardingConcluido, state.materias]);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas-light dark:bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-gutter-sm">
          <span className="font-headline text-headline-lg text-navy dark:text-on-canvas">
            semestra
          </span>
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            Carregando dados locais...
          </span>
        </div>
      </div>
    );
  }

  if (!state.preferencias.onboardingConcluido) {
    return <OnboardingView />;
  }

  function isNavActive(href: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function abrirSeletorSemestre(modoCriar = false) {
    setQuickMenuOpen(false);
    setCriandoSemestre(modoCriar);
    setMatricularPlanejadas(true);
    setSemesterModalOpen(true);
  }

  async function handleCriarSemestre(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!novoSemestreNome.trim()) return;
    await criarSemestre({
      nome: novoSemestreNome.trim(),
      dataInicio: novoSemestreInicio,
      dataFim: novoSemestreFim,
      ativar: true,
      ...(matricularPlanejadas && itensPlanejados.length > 0
        ? { itensMatrizPlanejadosIds: itensPlanejados.map((r) => r.item.id) }
        : {}),
    });
    setNovoSemestreNome('');
    setCriandoSemestre(false);
    setSemesterModalOpen(false);
  }

  const faculdade = state.curso?.faculdade ?? 'Minha Faculdade';
  const cursoNome = state.curso?.nome ?? '';
  const semestreLabel = semestreAtivo?.nome ?? 'Semestre';
  const ocultarNavInferiorMobile = isRotaFluxoDedicado(pathname);
  const ajustesAtivo = isNavActive('/ajustes');
  const pageTitle = TOP_LEVEL_TITLES[pathname] ?? null;

  return (
    <div className="min-h-screen bg-canvas-light text-on-offwhite dark:bg-canvas dark:text-on-canvas flex flex-col lg:flex-row">
      {/* Desktop Persistent Left Navigation Rail */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex w-64 shrink-0 min-h-screen bg-white dark:bg-canvas border-r border-outline-light dark:border-outline-dark p-gutter-xl flex-col justify-between sticky top-0 h-screen"
      >
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-md text-on-offwhite dark:text-on-canvas">
                semestra
              </span>
              <button
                type="button"
                onClick={() => abrirSeletorSemestre(false)}
                aria-label={`Alternar semestre ativo (${semestreLabel})`}
                className="inline-flex items-center gap-0.5 font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light hover:underline transition-colors duration-state-change ease-state-change"
              >
                <span>{semestreLabel}</span>
                <MaterialIcon name="expand_more" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
              {faculdade}
            </p>
          </div>

          <nav aria-label="Menu principal">
            <ul className="flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-full px-4 py-2.5 font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                        active
                          ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                          : 'text-offwhite-muted dark:text-on-canvas-muted hover:bg-offwhite dark:hover:bg-charcoal hover:text-on-offwhite dark:hover:text-on-canvas'
                      }`}
                    >
                      <MaterialIcon name={item.icon} filled={active} className="text-[20px]" />
                      <span>{item.desktopLabel}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <main
          className={`flex-1 w-full max-w-md mx-auto lg:max-w-6xl lg:mx-0 px-gutter-sm lg:px-gutter-xl pt-gutter-lg lg:pt-gutter-xl ${
            ocultarNavInferiorMobile ? 'pb-gutter-xl' : 'pb-24'
          } lg:pb-gutter-xl flex flex-col gap-gutter-sm`}
        >
          {/* Stitch Compact Top Header for Top-Level Pages */}
          {pageTitle && (
            <header className="px-gutter-xs lg:px-0 pb-gutter-xs lg:pb-gutter-md lg:border-b lg:border-outline-light lg:dark:border-outline-dark flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted flex items-center gap-1 flex-wrap">
                  <span>semestra</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => abrirSeletorSemestre(false)}
                    aria-label={`Semestre ${semestreLabel}`}
                    className="inline-flex items-center gap-0.5 font-metric tabular-nums text-navy dark:text-blue-light hover:underline transition-colors duration-state-change ease-state-change"
                  >
                    <span>{semestreLabel}</span>
                  </button>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{faculdade}</span>
                  {cursoNome && (
                    <span className="hidden lg:inline truncate">· {cursoNome}</span>
                  )}
                </div>
                <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-offwhite dark:text-on-canvas tracking-tight">
                  {pageTitle}
                </h1>
              </div>

              <div className="flex items-center gap-gutter-sm shrink-0">
                <div
                  ref={setHeaderSlotEl}
                  data-desktop-header-slot=""
                  className="hidden lg:flex items-center gap-gutter-sm"
                />

                <div className="flex flex-row items-center gap-2 shrink-0">
                  {ajustesAtivo ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setQuickMenuOpen(true)}
                        aria-label="Abrir menu rápido"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="add" className="text-[18px]" />
                      </button>
                      <Link
                        href="/"
                        aria-label="Fechar ajustes"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-offwhite text-on-offwhite border border-outline-light dark:border-transparent dark:bg-navy dark:text-on-navy hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="close" className="text-[18px]" />
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/ajustes"
                        aria-label="Ajustes"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-offwhite text-on-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal-elevated dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="settings" className="text-[18px]" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQuickMenuOpen(true)}
                        aria-label="Abrir menu rápido"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="add" className="text-[18px]" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </header>
          )}

          <DesktopHeaderSlotContext.Provider value={headerSlotEl}>
            {children}
          </DesktopHeaderSlotContext.Provider>
        </main>

        {/* Mobile Fixed 4-Tab Bottom Bar (oculto em fluxos dedicados) */}
        {!ocultarNavInferiorMobile && (
          <nav
            aria-label="Navegação inferior"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-canvas border-t border-outline-light dark:border-outline-dark"
          >
            <div className="max-w-md mx-auto grid grid-cols-4 py-2.5 px-2">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center gap-1 transition-colors duration-state-change ease-state-change ${
                      active
                        ? 'text-navy dark:text-on-canvas'
                        : 'text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-canvas'
                    }`}
                  >
                    <MaterialIcon name={item.icon} filled={active} className="text-[22px]" />
                    <span className="font-label text-label-sm">{item.mobileLabel}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>

      {/* Quick-Create (+) Menu Sheet */}
      {quickMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ações rápidas"
          className="fixed inset-0 z-40 bg-canvas/70 flex items-end lg:items-center justify-center p-0 lg:p-gutter-lg"
          onClick={() => setQuickMenuOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl lg:rounded-xl bg-white dark:bg-charcoal border-t lg:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
                adicionar rapidamente
              </h2>
              <button
                type="button"
                aria-label="Fechar menu rápido"
                onClick={() => setQuickMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  router.push('/materias/nova');
                }}
                className="w-full flex items-center gap-gutter-md rounded-xl border border-outline-light dark:border-transparent bg-offwhite text-on-offwhite p-gutter-md text-left hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <span className="w-10 h-10 rounded-full bg-navy text-on-navy flex items-center justify-center shrink-0">
                  <MaterialIcon name="menu_book" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-offwhite">Nova matéria</span>
                  <span className="font-body text-body-sm text-offwhite-muted">
                    Cadastrar matéria no semestre {semestreLabel}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  router.push('/grade?tab=agenda&nova=1');
                }}
                className="w-full flex items-center gap-gutter-md rounded-xl border border-outline-light dark:border-transparent bg-offwhite text-on-offwhite p-gutter-md text-left hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <span className="w-10 h-10 rounded-full bg-blue-mid text-on-blue-mid flex items-center justify-center shrink-0">
                  <MaterialIcon name="event_note" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-offwhite">
                    Nova tarefa/avaliação
                  </span>
                  <span className="font-body text-body-sm text-offwhite-muted">
                    Registrar prova, trabalho ou tarefa na Agenda
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => abrirSeletorSemestre(true)}
                className="w-full flex items-center gap-gutter-md rounded-xl border border-outline-light dark:border-transparent bg-offwhite text-on-offwhite p-gutter-md text-left hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <span className="w-10 h-10 rounded-full bg-blue-slate text-on-blue-slate flex items-center justify-center shrink-0">
                  <MaterialIcon name="calendar_add_on" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-offwhite">Novo semestre</span>
                  <span className="font-body text-body-sm text-offwhite-muted">
                    Criar e ativar um novo semestre letivo
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Semester Switcher & Creator Modal/Sheet */}
      {semesterModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gerenciar Semestres"
          className="fixed inset-0 z-40 bg-canvas/70 flex items-end lg:items-center justify-center p-0 lg:p-gutter-lg"
          onClick={() => setSemesterModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl lg:rounded-xl bg-white dark:bg-charcoal border-t lg:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
                {criandoSemestre ? 'novo semestre' : 'selecionar semestre'}
              </h2>
              <button
                type="button"
                aria-label="Fechar seletor de semestre"
                onClick={() => setSemesterModalOpen(false)}
                className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            {!criandoSemestre ? (
              <div className="flex flex-col gap-gutter-md">
                <ul className="flex flex-col gap-gutter-sm">
                  {state.semestres.map((sem) => (
                    <li key={sem.id}>
                      <button
                        type="button"
                        onClick={async () => {
                          await alternarSemestreAtivo(sem.id);
                          setSemesterModalOpen(false);
                        }}
                        className={`w-full flex items-center justify-between rounded-xl px-gutter-lg py-gutter-md text-left transition-colors duration-state-change ease-state-change ${
                          sem.ativo
                            ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                            : 'bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-bar-inactive/60 dark:hover:bg-blue-mid'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-metric tabular-nums text-title-md">{sem.nome}</span>
                          <span
                            className={`font-body text-body-sm ${
                              sem.ativo
                                ? 'text-blue-light dark:text-offwhite-muted'
                                : 'text-offwhite-muted dark:text-on-canvas-muted'
                            }`}
                          >
                            {sem.dataInicio} a {sem.dataFim}
                          </span>
                        </div>
                        <span className="rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm bg-blue-mid/20 dark:bg-charcoal/20">
                          {sem.ativo ? 'Ativo' : sem.arquivado ? 'Arquivado' : 'Inativo'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setCriandoSemestre(true)}
                  className="w-full flex items-center justify-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="add" className="text-[18px]" />
                  <span>Criar novo semestre</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleCriarSemestre} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="novo-semestre-nome"
                    className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Nome do semestre
                  </label>
                  <input
                    id="novo-semestre-nome"
                    type="text"
                    required
                    placeholder="Ex.: 2027.1"
                    value={novoSemestreNome}
                    onChange={(e) => setNovoSemestreNome(e.target.value)}
                    className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                  />
                </div>

                <div className="grid grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="novo-semestre-inicio"
                      className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
                    >
                      Início
                    </label>
                    <input
                      id="novo-semestre-inicio"
                      type="date"
                      required
                      value={novoSemestreInicio}
                      onChange={(e) => setNovoSemestreInicio(e.target.value)}
                      className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="novo-semestre-fim"
                      className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
                    >
                      Término
                    </label>
                    <input
                      id="novo-semestre-fim"
                      type="date"
                      required
                      value={novoSemestreFim}
                      onChange={(e) => setNovoSemestreFim(e.target.value)}
                      className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                    />
                  </div>
                </div>

                <MatriculaPlanejadasBanner
                  itensPlanejados={itensPlanejados}
                  matricular={matricularPlanejadas}
                  onToggle={setMatricularPlanejadas}
                  inputId="novo-semestre-matricular-planejadas"
                />

                <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setCriandoSemestre(false)}
                    className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-md py-gutter-md font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-md py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                  >
                    Salvar semestre
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal de Novidades / Histórico de versões */}
      <NovidadesModal />
    </div>
  );
}
