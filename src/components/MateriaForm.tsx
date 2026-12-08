'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
      <div className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl">
        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Carregando matéria...
        </span>
      </div>
    );
  }

  if (isEdicao && !loading && !materiaExistente) {
    return (
      <div className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl">
        <h1 className="font-headline text-headline-md">Matéria não encontrada</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          A matéria solicitada não foi encontrada neste dispositivo.
        </p>
        <Link
          href="/"
          className="self-start rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg"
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

  return (
    <div className="flex flex-col gap-gutter-xl max-w-2xl">
      {/* Task-Flow Header */}
      <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <Link
            href={isEdicao && materiaExistente ? `/materias/${materiaExistente.id}` : '/'}
            aria-label="Fechar formulário"
            className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </Link>
          <div className="flex flex-col">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {isEdicao ? 'Editar Matéria' : 'Nova Matéria'}
            </h1>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Semestre <span className="font-metric tabular-nums">{semestreLabel}</span>
            </span>
          </div>
        </div>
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
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-nome"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Nome da matéria
            </label>
            <input
              id="materia-nome"
              type="text"
              required
              placeholder="Ex.: Estruturas de Dados II"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ícone identificador
            </span>
            <div
              role="radiogroup"
              aria-label="Ícone identificador"
              className="grid grid-cols-4 gap-gutter-sm"
            >
              {ICONES_MATERIA.map((item) => {
                const selected = icone === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={item.label}
                    onClick={() => setIcone(item.id)}
                    className={`flex flex-col items-center justify-center gap-gutter-xs rounded border py-gutter-md px-gutter-xs transition-colors duration-state-change ${
                      selected
                        ? 'border-navy bg-navy text-on-navy dark:border-dark-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    <MaterialIcon name={item.id} className="text-[22px]" />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Card 2: Carga horária, Limite de faltas & Modo de média */}
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="materia-carga"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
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
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="materia-limite-faltas"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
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
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Modo de média
            </span>
            <div
              role="radiogroup"
              aria-label="Modo de média"
              className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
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
                    className={`rounded-sm py-gutter-sm font-label text-label-lg transition-colors duration-state-change ${
                      active
                        ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Card 3: Encontros semanais */}
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Encontros semanais
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Selecione os dias de aula e ajuste horário, duração em horas e sala de cada bloco.
            </p>
          </div>

          <div className="grid grid-cols-6 gap-gutter-xs">
            {DIAS_SEMANA_OPTIONS.map((dia) => {
              const ativo = diasSelecionados.has(dia.id);
              return (
                <button
                  key={dia.id}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => alternarDia(dia.id)}
                  className={`rounded border py-gutter-sm font-label text-label-sm uppercase transition-colors duration-state-change ${
                    ativo
                      ? 'border-navy bg-navy text-on-navy dark:border-dark-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {dia.curto}
                </button>
              );
            })}
          </div>

          {diasSelecionados.size >= 2 && (
            <div className="flex items-center justify-between gap-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {feedbackCopia
                  ? 'Horário copiado para os demais dias marcados.'
                  : 'Replicar o primeiro bloco para os demais dias selecionados.'}
              </span>
              <button
                type="button"
                onClick={copiarHorarioParaOutrosDias}
                className="shrink-0 inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container transition-colors duration-state-change"
              >
                <MaterialIcon name="content_copy" className="text-[15px]" />
                <span>Copiar horário para outros dias</span>
              </button>
            </div>
          )}

          {encontrosOrdenados.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-sm">
              Nenhum dia selecionado. Toque nos dias acima para configurar os encontros da matéria.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {encontrosOrdenados.map((enc) => (
                <div
                  key={enc.draftId}
                  data-testid="encontro-item"
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-navy dark:text-dark-primary">
                      {nomeDiaSemana(enc.diaSemana)}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => adicionarOutroBlocoNoDia(enc.diaSemana)}
                        className="inline-flex items-center gap-1 rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <MaterialIcon name="add" className="text-[14px]" />
                        <span>Outro bloco</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover encontro de ${nomeDiaSemana(enc.diaSemana)}`}
                        onClick={() => removerEncontro(enc.draftId)}
                        className="inline-flex items-center justify-center w-7 h-7 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-dark-error hover:bg-light-error-container/40 transition-colors duration-state-change"
                      >
                        <MaterialIcon name="delete" className="text-[16px]" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor={`enc-hora-${enc.draftId}`}
                        className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-metric tabular-nums text-body-md"
                      />
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor={`enc-duracao-${enc.draftId}`}
                        className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-metric tabular-nums text-body-md"
                      />
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor={`enc-local-${enc.draftId}`}
                        className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-md"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Card 4: Informações complementares */}
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-professor"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Professor(a)
            </label>
            <input
              id="materia-professor"
              type="text"
              placeholder="Ex.: Prof. Ricardo Mendes"
              value={professor}
              onChange={(e) => setProfessor(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-sala"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Sala / Bloco padrão
            </label>
            <input
              id="materia-sala"
              type="text"
              placeholder="Ex.: Bloco B, Sala 304"
              value={sala}
              onChange={(e) => setSala(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-link"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Link rápido (Classroom / Drive)
            </label>
            <input
              id="materia-link"
              type="url"
              placeholder="https://classroom.google.com/..."
              value={linkRapido}
              onChange={(e) => setLinkRapido(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </div>
        </section>

        {erro && (
          <p
            role="alert"
            className="rounded border border-light-error bg-light-error-container text-light-on-error-container dark:border-dark-error dark:bg-dark-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-sm"
          >
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={salvando}
          className="w-full rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
        >
          {salvando
            ? 'Salvando...'
            : isEdicao
              ? 'Salvar alterações'
              : 'Salvar matéria'}
        </button>

        {isEdicao && materiaExistente && (
          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-lg flex flex-col gap-gutter-sm">
            {!confirmandoExclusao ? (
              <button
                type="button"
                onClick={() => setConfirmandoExclusao(true)}
                className="w-full rounded border border-light-error dark:border-dark-error text-light-error dark:text-dark-error px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-error-container/30 transition-colors duration-state-change"
              >
                Excluir matéria
              </button>
            ) : (
              <div className="rounded-md border border-light-error dark:border-dark-error bg-light-error-container/40 dark:bg-dark-error-container/30 p-gutter-md flex flex-col gap-gutter-sm">
                <p className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                  Tem certeza que deseja excluir <strong>{materiaExistente.nome}</strong>? Essa ação
                  remove todos os encontros, notas, faltas e tarefas desta matéria.
                </p>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setConfirmandoExclusao(false)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmarExclusao}
                    disabled={salvando}
                    className="rounded bg-light-error text-light-on-error dark:bg-dark-error dark:text-dark-on-error px-gutter-md py-gutter-sm font-label text-label-lg"
                  >
                    Confirmar exclusão
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
