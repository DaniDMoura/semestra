'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  DiaSemana,
  ICONES_MATERIA,
  IconeMateria,
  ItemMatriz,
  ModoMedia,
} from '@/domain/types';
import { DIAS_SEMANA_OPTIONS, nomeDiaSemana } from '@/domain/formatters';
import { resolverItensMatriz } from '@/domain/matriz';
import { useSemestra } from '@/context/SemestraProvider';
import { MaterialIcon } from './MaterialIcon';
import { MateriaMatrizPicker } from './MateriaMatrizPicker';

interface EncontroDraft {
  draftId: string;
  id?: string;
  diaSemana: DiaSemana;
  horarioInicio: string;
  duracaoHoras: number;
  local: string;
}

interface MateriaFormProps {
  materiaId?: string;
}

const SURFACE_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

const INPUT_CLASS =
  'rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated px-4 py-3 font-body text-body-md text-light-on-surface dark:text-nocturne-ink focus:border-navy dark:focus:border-midnight-accent focus:outline-none transition-colors duration-state-change';

const INPUT_METRIC_CLASS =
  'rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated px-4 py-3 font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-nocturne-ink focus:border-navy dark:focus:border-midnight-accent focus:outline-none transition-colors duration-state-change';

const LABEL_CLASS = 'font-label text-label-sm text-navy dark:text-midnight-accent';

let draftCounter = 0;
function nextDraftId(): string {
  draftCounter += 1;
  return `draft_enc_${draftCounter}`;
}

export function MateriaForm({ materiaId }: MateriaFormProps) {
  const router = useRouter();
  const { state, loading, semestreAtivo, criarMateria, atualizarMateria, excluirMateria } =
    useSemestra();

  const materiaExistente = useMemo(
    () => (materiaId ? state.materias.find((m) => m.id === materiaId) ?? null : null),
    [materiaId, state.materias],
  );

  const isEdicao = Boolean(materiaId);

  const [inicializado, setInicializado] = useState(!isEdicao);
  const [itemMatrizId, setItemMatrizId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [icone, setIcone] = useState<IconeMateria>('account_tree');
  const [cargaHoraria, setCargaHoraria] = useState('60');
  const [limiteFaltas, setLimiteFaltas] = useState(
    String(state.curso?.limiteFaltasPercentual ?? 25),
  );
  const [modoMedia, setModoMedia] = useState<ModoMedia>('simples');
  const [professor, setProfessor] = useState('');
  const [sala, setSala] = useState('');
  const [linkRapido, setLinkRapido] = useState('');
  const [encontros, setEncontros] = useState<EncontroDraft[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [feedbackCopia, setFeedbackCopia] = useState(false);

  useEffect(() => {
    if (!isEdicao || inicializado || loading) return;
    if (!materiaExistente) return;

    setItemMatrizId(materiaExistente.itemMatrizId ?? null);
    setNome(materiaExistente.nome);
    setIcone(materiaExistente.icone);
    setCargaHoraria(String(materiaExistente.cargaHoraria));
    setLimiteFaltas(String(materiaExistente.limiteFaltasPercentual));
    setModoMedia(materiaExistente.modoMedia);
    setProfessor(materiaExistente.professor ?? '');
    setSala(materiaExistente.sala ?? '');
    setLinkRapido(materiaExistente.linkRapido ?? '');
    setEncontros(
      materiaExistente.encontros.map((enc) => ({
        draftId: nextDraftId(),
        id: enc.id,
        diaSemana: enc.diaSemana,
        horarioInicio: enc.horarioInicio,
        duracaoHoras: enc.duracaoHoras,
        local: enc.local ?? '',
      })),
    );
    setInicializado(true);
  }, [isEdicao, inicializado, loading, materiaExistente]);

  const matrizCurricular = state.matrizCurricular;
  const possuiItensMatriz = Boolean(matrizCurricular && matrizCurricular.itens.length > 0);

  const itensMatrizResolvidos = useMemo(() => {
    if (!matrizCurricular) return new Map();
    return resolverItensMatriz(matrizCurricular.itens, state.materias);
  }, [matrizCurricular, state.materias]);

  function handleSelecionarItemMatriz(item: ItemMatriz | null) {
    if (!item) {
      setItemMatrizId(null);
      return;
    }
    setItemMatrizId(item.id);
    setNome(item.nome);
    setCargaHoraria(String(item.cargaHoraria));
  }

  const diasSelecionados = useMemo(
    () => new Set<DiaSemana>(encontros.map((e) => e.diaSemana)),
    [encontros],
  );

  const encontrosOrdenados = useMemo(() => {
    return [...encontros].sort((a, b) => a.diaSemana - b.diaSemana);
  }, [encontros]);

  function alternarDia(dia: DiaSemana) {
    if (diasSelecionados.has(dia)) {
      setEncontros((prev) => prev.filter((e) => e.diaSemana !== dia));
    } else {
      const referencia = encontros[0];
      setEncontros((prev) => [
        ...prev,
        {
          draftId: nextDraftId(),
          diaSemana: dia,
          horarioInicio: referencia?.horarioInicio ?? '08:00',
          duracaoHoras: referencia?.duracaoHoras ?? 2,
          local: referencia?.local ?? sala,
        },
      ]);
    }
  }

  function adicionarOutroBlocoNoDia(dia: DiaSemana) {
    setEncontros((prev) => [
      ...prev,
      {
        draftId: nextDraftId(),
        diaSemana: dia,
        horarioInicio: '14:00',
        duracaoHoras: 2,
        local: sala,
      },
    ]);
  }

  function atualizarEncontro(draftId: string, parcial: Partial<Omit<EncontroDraft, 'draftId'>>) {
    setEncontros((prev) =>
      prev.map((item) => (item.draftId === draftId ? { ...item, ...parcial } : item)),
    );
  }

  function removerEncontro(draftId: string) {
    setEncontros((prev) => prev.filter((item) => item.draftId !== draftId));
  }

  function copiarHorarioParaOutrosDias() {
    if (encontrosOrdenados.length < 2) return;
    const origem = encontrosOrdenados[0];
    setEncontros((prev) =>
      prev.map((item) =>
        item.diaSemana === origem.diaSemana
          ? item
          : {
              ...item,
              horarioInicio: origem.horarioInicio,
              duracaoHoras: origem.duracaoHoras,
              local: origem.local,
            },
      ),
    );
    setFeedbackCopia(true);
    setTimeout(() => setFeedbackCopia(false), 2500);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);

    if (!nome.trim()) {
      setErro('Informe o nome da matéria.');
      return;
    }

    const cargaNum = Number(cargaHoraria);
    if (!Number.isFinite(cargaNum) || cargaNum <= 0) {
      setErro('Informe uma carga horária válida em horas.');
      return;
    }

    const limiteNum = Number(limiteFaltas);
    if (!Number.isFinite(limiteNum) || limiteNum < 0 || limiteNum > 100) {
      setErro('Informe um limite de faltas entre 0% e 100%.');
      return;
    }

    const encontrosPayload = encontrosOrdenados.map((enc) => ({
      ...(enc.id ? { id: enc.id } : {}),
      diaSemana: enc.diaSemana,
      horarioInicio: enc.horarioInicio || '08:00',
      duracaoHoras: Math.max(1, Number(enc.duracaoHoras) || 2),
      local: enc.local.trim() || undefined,
    }));

    setSalvando(true);
    try {
      if (isEdicao && materiaExistente) {
        await atualizarMateria(materiaExistente.id, {
          itemMatrizId,
          nome: nome.trim(),
          icone,
          cargaHoraria: cargaNum,
          limiteFaltasPercentual: limiteNum,
          modoMedia,
          professor: professor.trim() || undefined,
          sala: sala.trim() || undefined,
          linkRapido: linkRapido.trim() || undefined,
          encontros: encontrosPayload,
        });
        router.push(`/materias/${materiaExistente.id}`);
      } else {
        if (!semestreAtivo) {
          setErro('Nenhum semestre ativo encontrado.');
          return;
        }
        await criarMateria({
          semestreId: semestreAtivo.id,
          ...(itemMatrizId ? { itemMatrizId } : {}),
          nome: nome.trim(),
          icone,
          cargaHoraria: cargaNum,
          limiteFaltasPercentual: limiteNum,
          modoMedia,
          professor: professor.trim() || undefined,
          sala: sala.trim() || undefined,
          linkRapido: linkRapido.trim() || undefined,
          encontros: encontrosPayload,
        });
        router.push('/');
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a matéria.');
    } finally {
      setSalvando(false);
    }
  }

  async function handleConfirmarExclusao() {
    if (!materiaExistente) return;
    setSalvando(true);
    try {
      await excluirMateria(materiaExistente.id);
      router.push('/');
    } finally {
      setSalvando(false);
    }
  }

  if (isEdicao && (loading || (materiaExistente && !inicializado))) {
    return (
      <div className="flex flex-col gap-gutter-md rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-xl">
        <span className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
          Carregando matéria...
        </span>
      </div>
    );
  }

  if (isEdicao && !loading && !materiaExistente) {
    return (
      <div className="flex flex-col gap-gutter-md rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-xl">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-nocturne-ink">
          Matéria não encontrada
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
          A matéria solicitada não foi encontrada neste dispositivo.
        </p>
        <Link
          href="/"
          className="self-start rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-2.5 font-label text-label-lg"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  const semestreLabel =
    isEdicao && materiaExistente
      ? state.semestres.find((s) => s.id === materiaExistente.semestreId)?.nome ??
        semestreAtivo?.nome ??
        ''
      : semestreAtivo?.nome ?? '';

  const subtituloHeader = ['semestra', semestreLabel, state.curso?.faculdade]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-gutter-lg max-w-2xl mx-auto w-full">
      {/* Contextual Header (Stitch v1.1) */}
      <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted truncate">
            {subtituloHeader}
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-nocturne-ink tracking-tight">
            {isEdicao ? 'Editar Matéria' : 'Nova Matéria'}
          </h1>
        </div>
        <Link
          href={isEdicao && materiaExistente ? `/materias/${materiaExistente.id}` : '/'}
          aria-label="Fechar formulário"
          className="w-9 h-9 shrink-0 rounded-full bg-bento-surface dark:bg-nocturne-surface-elevated text-light-on-surface dark:text-nocturne-ink hover:bg-midnight-ice dark:hover:bg-midnight-elevated flex items-center justify-center transition-colors duration-state-change"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </Link>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
        {possuiItensMatriz && matrizCurricular && (
          <MateriaMatrizPicker
            matriz={matrizCurricular}
            itensResolvidos={itensMatrizResolvidos}
            selectedItemId={itemMatrizId}
            onSelect={handleSelecionarItemMatriz}
          />
        )}

        {/* Card 1: Nome & Ícone identificador */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="materia-nome" className={LABEL_CLASS}>
              Nome da matéria
            </label>
            <input
              id="materia-nome"
              type="text"
              required
              placeholder="Ex.: Estruturas de Dados II"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant/50 dark:border-nocturne-border pt-gutter-md">
            <div className="flex items-center justify-between">
              <span className={LABEL_CLASS}>Ícone identificador</span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                escolha 1
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Ícone identificador"
              className="grid grid-cols-4 gap-2.5"
            >
              {ICONES_MATERIA.map((item) => {
                const selected = icone === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setIcone(item.id)}
                    className={`h-12 rounded-xl flex items-center justify-center transition-colors duration-state-change ${
                      selected
                        ? 'bg-navy text-on-navy dark:bg-midnight-ice dark:text-navy'
                        : 'border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated text-light-on-surface-variant dark:text-nocturne-ink hover:border-navy dark:hover:border-midnight-accent'
                    }`}
                  >
                    <MaterialIcon name={item.id} className="text-[22px]" />
                  </motion.button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Card 2: Carga horária, Limite de faltas & Modo de média */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="materia-carga" className={LABEL_CLASS}>
                Carga horária (h)
              </label>
              <input
                id="materia-carga"
                type="number"
                min={1}
                step={1}
                required
                value={cargaHoraria}
                onChange={(e) => setCargaHoraria(e.target.value)}
                className={INPUT_METRIC_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="materia-limite-faltas" className={LABEL_CLASS}>
                Limite de faltas (%)
              </label>
              <input
                id="materia-limite-faltas"
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={limiteFaltas}
                onChange={(e) => setLimiteFaltas(e.target.value)}
                className={INPUT_METRIC_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL_CLASS}>Modo de média</span>
            <div
              role="radiogroup"
              aria-label="Modo de média"
              className="grid grid-cols-2 p-1 rounded-full bg-bento-surface dark:bg-nocturne-canvas border border-light-outline-variant/50 dark:border-nocturne-border"
            >
              {(
                [
                  { id: 'simples', label: 'Simples' },
                  { id: 'ponderada', label: 'Ponderada' },
                ] as const
              ).map((option) => {
                const active = modoMedia === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setModoMedia(option.id)}
                    className={`relative rounded-full py-2 font-label text-label-lg transition-colors duration-state-change ${
                      active
                        ? 'text-on-navy dark:text-bento-ink'
                        : 'text-bento-muted dark:text-nocturne-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="materia-modo-media-indicator"
                        transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-navy dark:bg-bento-surface"
                      />
                    )}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Card 3: Encontros semanais */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-nocturne-ink">
              Encontros semanais
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
              Selecione os dias de aula e ajuste horário, duração em horas e sala de cada bloco.
            </p>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {DIAS_SEMANA_OPTIONS.map((dia) => {
              const ativo = diasSelecionados.has(dia.id);
              return (
                <button
                  key={dia.id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => alternarDia(dia.id)}
                  className={`h-10 rounded-full font-label text-label-sm transition-colors duration-state-change ${
                    ativo
                      ? 'bg-navy text-on-navy dark:bg-midnight-ice dark:text-navy'
                      : 'border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated text-light-on-surface-variant dark:text-nocturne-muted hover:border-navy dark:hover:border-midnight-accent'
                  }`}
                >
                  {dia.curto}
                </button>
              );
            })}
          </div>

          {diasSelecionados.size >= 2 && (
            <div className="flex items-center justify-between gap-gutter-sm rounded-xl bg-bento-surface/70 dark:bg-nocturne-surface-elevated px-gutter-md py-2.5 border border-light-outline-variant/50 dark:border-nocturne-border">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                {feedbackCopia
                  ? 'Horário copiado para os demais dias marcados.'
                  : 'Replicar o primeiro bloco para os demais dias selecionados.'}
              </span>
              <button
                type="button"
                onClick={copiarHorarioParaOutrosDias}
                className="shrink-0 inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface px-3 py-1.5 font-label text-label-sm text-navy dark:text-midnight-accent hover:border-navy transition-colors duration-state-change"
              >
                <MaterialIcon name="content_copy" className="text-[15px]" />
                <span>Copiar horário para outros dias</span>
              </button>
            </div>
          )}

          {encontrosOrdenados.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted py-gutter-sm">
              Nenhum dia selecionado. Toque nos dias acima para configurar os encontros da matéria.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {encontrosOrdenados.map((enc) => (
                <motion.div
                  key={enc.draftId}
                  data-testid="encontro-item"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SURFACE_TRANSITION}
                  className="rounded-xl border border-light-outline-variant/70 dark:border-nocturne-border bg-bento-surface/50 dark:bg-nocturne-surface-elevated p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-navy dark:text-midnight-ice">
                      {nomeDiaSemana(enc.diaSemana)}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => adicionarOutroBlocoNoDia(enc.diaSemana)}
                        className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface px-3 py-1 font-label text-label-sm text-light-on-surface-variant dark:text-nocturne-ink hover:border-navy transition-colors duration-state-change"
                      >
                        <MaterialIcon name="add" className="text-[14px]" />
                        <span>Outro bloco</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover encontro de ${nomeDiaSemana(enc.diaSemana)}`}
                        onClick={() => removerEncontro(enc.draftId)}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-light-outline-variant dark:border-nocturne-border text-light-error dark:text-dark-error hover:bg-light-error-container/40 transition-colors duration-state-change"
                      >
                        <MaterialIcon name="delete" className="text-[16px]" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`enc-hora-${enc.draftId}`}
                        className={LABEL_CLASS}
                      >
                        Horário
                      </label>
                      <input
                        id={`enc-hora-${enc.draftId}`}
                        type="time"
                        required
                        value={enc.horarioInicio}
                        onChange={(e) =>
                          atualizarEncontro(enc.draftId, { horarioInicio: e.target.value })
                        }
                        className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface px-3 py-2 font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`enc-duracao-${enc.draftId}`}
                        className={LABEL_CLASS}
                      >
                        Duração (h)
                      </label>
                      <input
                        id={`enc-duracao-${enc.draftId}`}
                        type="number"
                        min={1}
                        max={12}
                        step={1}
                        required
                        value={enc.duracaoHoras}
                        onChange={(e) =>
                          atualizarEncontro(enc.draftId, {
                            duracaoHoras: Number(e.target.value) || 0,
                          })
                        }
                        className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface px-3 py-2 font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`enc-local-${enc.draftId}`}
                        className={LABEL_CLASS}
                      >
                        Sala / Local
                      </label>
                      <input
                        id={`enc-local-${enc.draftId}`}
                        type="text"
                        placeholder={sala || 'Ex.: Lab 102'}
                        value={enc.local}
                        onChange={(e) =>
                          atualizarEncontro(enc.draftId, { local: e.target.value })
                        }
                        className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface px-3 py-2 font-body text-body-md text-light-on-surface dark:text-nocturne-ink"
                      />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* Card 4: Informações complementares */}
        <section className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="materia-professor" className={LABEL_CLASS}>
              Professor(a)
            </label>
            <input
              id="materia-professor"
              type="text"
              placeholder="Ex.: Prof. Ricardo Mendes"
              value={professor}
              onChange={(e) => setProfessor(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="materia-sala" className={LABEL_CLASS}>
              Sala / Bloco padrão
            </label>
            <input
              id="materia-sala"
              type="text"
              placeholder="Ex.: Bloco B, Sala 304"
              value={sala}
              onChange={(e) => setSala(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="materia-link" className={LABEL_CLASS}>
              Link rápido (Classroom / Drive)
            </label>
            <input
              id="materia-link"
              type="url"
              placeholder="https://classroom.google.com/..."
              value={linkRapido}
              onChange={(e) => setLinkRapido(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </section>

        {erro && (
          <p
            role="alert"
            className="rounded-xl border border-light-error bg-light-error-container text-light-on-error-container dark:border-dark-error dark:bg-dark-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={salvando}
          className="w-full rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-6 py-3.5 font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change disabled:opacity-60"
        >
          {salvando
            ? 'Salvando...'
            : isEdicao
              ? 'Salvar alterações'
              : 'Salvar matéria'}
        </button>

        {isEdicao && materiaExistente && (
          <div className="border-t border-light-outline-variant/60 dark:border-nocturne-border pt-gutter-lg flex flex-col gap-gutter-sm">
            {!confirmandoExclusao ? (
              <button
                type="button"
                onClick={() => setConfirmandoExclusao(true)}
                className="w-full rounded-full border border-light-error dark:border-dark-error text-light-error dark:text-dark-error px-6 py-3 font-label text-label-lg hover:bg-light-error-container/30 transition-colors duration-state-change"
              >
                Excluir matéria
              </button>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SURFACE_TRANSITION}
                className="rounded-2xl border border-light-error dark:border-dark-error bg-light-error-container/40 dark:bg-dark-error-container/30 p-gutter-md flex flex-col gap-gutter-sm"
              >
                <p className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                  Tem certeza que deseja excluir <strong>{materiaExistente.nome}</strong>? Essa ação
                  remove todos os encontros, notas, faltas e tarefas desta matéria.
                </p>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setConfirmandoExclusao(false)}
                    className="rounded-full border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface-elevated px-4 py-2.5 font-label text-label-lg text-light-on-surface dark:text-nocturne-ink"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmarExclusao}
                    disabled={salvando}
                    className="rounded-full bg-light-error text-light-on-error dark:bg-dark-error dark:text-dark-on-error px-4 py-2.5 font-label text-label-lg"
                  >
                    Confirmar exclusão
                  </button>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
