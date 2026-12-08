'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSemestra } from '@/context/SemestraProvider';
import { obterItensPlanejadosMatriz } from '@/domain/matriz';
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
  { href: '/', mobileLabel: 'Início', desktopLabel: 'Início', icon: 'home' },
  {
    href: '/grade',
    mobileLabel: 'Grade',
    desktopLabel: 'Grade & Agenda',
    icon: 'calendar_view_week',
  },
  {
    href: '/curso',
    mobileLabel: 'Curso',
    desktopLabel: 'Curso',
    icon: 'account_tree',
  },
  {
    href: '/historico',
    mobileLabel: 'Histórico',
    desktopLabel: 'Histórico & CR',
    icon: 'school',
  },
];

function formatarDataCurta(data: Date): string {
  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const meses = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const diaSemana = dias[data.getDay()];
  const diaMes = String(data.getDate()).padStart(2, '0');
  const mes = meses[data.getMonth()];
  return `${diaSemana}, ${diaMes} ${mes}`;
}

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

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state, loading, semestreAtivo, criarSemestre, alternarSemestreAtivo } = useSemestra();
  const pathname = usePathname();
  const router = useRouter();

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

  const dataFormatada = useMemo(() => formatarDataCurta(new Date()), []);

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-gutter-sm">
          <span className="font-headline text-headline-lg text-navy dark:text-dark-primary">
            semestra
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
  const semestreLabel = semestreAtivo?.nome ?? 'Semestre';
  const ocultarNavInferiorMobile = isRotaFluxoDedicado(pathname);
  const ajustesAtivo = isNavActive('/ajustes');

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface flex flex-col lg:flex-row">
      {/* Desktop Persistent Sidebar */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex w-64 shrink-0 min-h-screen border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex-col justify-between sticky top-0 h-screen"
      >
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex flex-col gap-gutter-xs pb-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg text-navy dark:text-dark-primary">
                semestra
              </span>
              <button
                type="button"
                onClick={() => abrirSeletorSemestre(false)}
                aria-label={`Alternar semestre ativo (${semestreLabel})`}
                className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs font-metric tabular-nums text-label-sm uppercase text-navy dark:text-dark-primary hover:bg-light-surface-container transition-colors duration-state-change"
              >
                <span>{semestreLabel}</span>
                <MaterialIcon name="expand_more" className="text-[14px]" />
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {faculdade}
            </p>
          </div>

          <nav className="flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-gutter-md rounded px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change ${
                    active
                      ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <MaterialIcon name={item.icon} filled={active} className="text-[20px]" />
                  <span>{item.desktopLabel}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <Link
            href="/materias/nova"
            className="w-full flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
          >
            <MaterialIcon name="add" className="text-[20px]" />
            <span>Nova Matéria</span>
          </Link>
          <button
            type="button"
            onClick={() => setQuickMenuOpen(true)}
            className="w-full flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <MaterialIcon name="bolt" className="text-[16px]" />
            <span>Menu rápido</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Sticky Top Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-headline text-headline-lg text-navy dark:text-dark-primary">
                semestra
              </span>
              <button
                type="button"
                onClick={() => abrirSeletorSemestre(false)}
                aria-label={`Semestre ${semestreLabel}`}
                className="inline-flex items-center gap-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs font-metric tabular-nums text-label-sm uppercase text-navy dark:text-dark-primary"
              >
                <span>{semestreLabel}</span>
                <MaterialIcon name="expand_more" className="text-[14px]" />
              </button>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {faculdade}
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {dataFormatada}
            </span>
            <button
              type="button"
              onClick={() => setQuickMenuOpen(true)}
              aria-label="Abrir menu rápido"
              className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex items-center justify-center text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <MaterialIcon name="add" className="text-[20px]" />
            </button>
            <Link
              href="/ajustes"
              aria-label="Ajustes"
              aria-current={ajustesAtivo ? 'page' : undefined}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors duration-state-change ${
                ajustesAtivo
                  ? 'border-navy bg-navy text-on-navy dark:border-dark-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <MaterialIcon name="settings" filled={ajustesAtivo} className="text-[20px]" />
            </Link>
          </div>
        </header>

        {/* Desktop Top Utility Header */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-xl py-gutter-md items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {state.curso?.nome ?? 'Meu Curso'}
            </span>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {dataFormatada}
            </span>
            <Link
              href="/ajustes"
              aria-label="Ajustes"
              aria-current={ajustesAtivo ? 'page' : undefined}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors duration-state-change ${
                ajustesAtivo
                  ? 'border-navy bg-navy text-on-navy dark:border-dark-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <MaterialIcon name="settings" filled={ajustesAtivo} className="text-[20px]" />
            </Link>
          </div>
        </header>

        {/* Main Workspace */}
        <main
          className={`flex-1 w-full max-w-md mx-auto lg:max-w-5xl lg:mx-0 px-page-margin lg:px-gutter-xl pt-gutter-lg lg:pt-gutter-xl ${
            ocultarNavInferiorMobile ? 'pb-gutter-xl' : 'pb-24'
          } lg:pb-gutter-xl flex flex-col gap-section`}
        >
          {children}
        </main>

        {/* Mobile Fixed 4-Tab Bottom Bar (oculto em fluxos dedicados) */}
        {!ocultarNavInferiorMobile && (
          <nav
            aria-label="Navegação inferior"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-20 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant"
          >
            <div className="max-w-md mx-auto grid grid-cols-4">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex flex-col items-center justify-center gap-0.5 py-gutter-sm transition-colors duration-state-change ${
                      active
                        ? 'text-navy dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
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
          className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
          onClick={() => setQuickMenuOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Adicionar rapidamente
              </h2>
              <button
                type="button"
                aria-label="Fechar menu rápido"
                onClick={() => setQuickMenuOpen(false)}
                className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  router.push('/materias/nova');
                }}
                className="w-full flex items-center gap-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <MaterialIcon name="menu_book" className="text-navy dark:text-dark-primary" />
                <div className="flex flex-col">
                  <span className="font-title text-title-md">Nova matéria</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                className="w-full flex items-center gap-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <MaterialIcon name="event_note" className="text-navy dark:text-dark-primary" />
                <div className="flex flex-col">
                  <span className="font-title text-title-md">Nova tarefa/avaliação</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Registrar prova, trabalho ou tarefa na Agenda
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => abrirSeletorSemestre(true)}
                className="w-full flex items-center gap-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <MaterialIcon name="calendar_add_on" className="text-navy dark:text-dark-primary" />
                <div className="flex flex-col">
                  <span className="font-title text-title-md">Novo semestre</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
          className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
          onClick={() => setSemesterModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {criandoSemestre ? 'Novo Semestre' : 'Selecionar Semestre'}
              </h2>
              <button
                type="button"
                aria-label="Fechar seletor de semestre"
                onClick={() => setSemesterModalOpen(false)}
                className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[20px]" />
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
                        className={`w-full flex items-center justify-between rounded border px-gutter-md py-gutter-md text-left transition-colors duration-state-change ${
                          sem.ativo
                            ? 'border-navy bg-navy text-on-navy dark:border-dark-primary dark:bg-dark-primary dark:text-dark-on-primary'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:bg-light-surface-container-low'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-metric tabular-nums text-title-md">{sem.nome}</span>
                          <span
                            className={`font-body text-body-sm ${
                              sem.ativo
                                ? 'text-on-navy/80 dark:text-dark-on-primary/80'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {sem.dataInicio} a {sem.dataFim}
                          </span>
                        </div>
                        <span className="rounded-full px-gutter-sm py-gutter-xs text-label-sm uppercase border border-current/20">
                          {sem.ativo ? 'Ativo' : sem.arquivado ? 'Arquivado' : 'Inativo'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setCriandoSemestre(true)}
                  className="w-full flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-lg py-gutter-md font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <MaterialIcon name="add" className="text-[20px]" />
                  <span>Criar novo semestre</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleCriarSemestre} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="novo-semestre-nome"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                  />
                </div>

                <div className="grid grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="novo-semestre-inicio"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Início
                    </label>
                    <input
                      id="novo-semestre-inicio"
                      type="date"
                      required
                      value={novoSemestreInicio}
                      onChange={(e) => setNovoSemestreInicio(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                    />
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="novo-semestre-fim"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Término
                    </label>
                    <input
                      id="novo-semestre-fim"
                      type="date"
                      required
                      value={novoSemestreFim}
                      onChange={(e) => setNovoSemestreFim(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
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
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-label text-label-lg"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-navy text-on-navy px-gutter-md py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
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
