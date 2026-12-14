# Semestra

Planejador acadêmico local-first para acompanhar progresso do curso, grade semanal, agenda, faltas, avaliações e coeficiente de rendimento (CR).

## Language

### Estrutura Acadêmica

**Curso**:
Programa acadêmico do aluno (ex.: Engenharia de Software), definindo faculdade, carga horária total, meta de **Atividades Complementares**, datas de início e previsão de término, além das regras padrão de aprovação e faltas.
_Avoid_: Graduação, programa

**Atividade Complementar**:
Registro extracurricular com carga horária (ex.: extensão, monitoria, iniciação científica, evento ou curso livre) que conta imediatamente para a meta de horas complementares e, até esse teto, para o progresso total do **Curso**.
_Avoid_: Hora complementar avulsa, certificado, atividade extracurricular

**Semestre**:
Ciclo letivo com identificador (ex.: `2026.2`), data de início e data de término, que agrupa as **Matérias** cursadas naquele intervalo. Um **Semestre** pode estar ativo ou arquivado.
_Avoid_: Termo, ciclo

**Matriz Curricular**:
Mapa estrutural do **Curso** dividido em **Períodos** e optativas, contendo os **Itens da Matriz** com carga horária e pré-requisitos. É opcional e independe das matrículas em **Semestres**.
_Avoid_: Fluxograma, ementa, grade de curso

**Período**:
Etapa sequencial da **Matriz Curricular** (ex.: `1º período` a `10º período`) que agrupa **Itens da Matriz** recomendados para aquela fase do **Curso**. Não confundir com **Semestre** (ciclo letivo no calendário).
_Avoid_: Semestre curricular, fase, etapa

**Item da Matriz**:
Entrada do catálogo da **Matriz Curricular** (obrigatória em um **Período** ou optativa) com carga horária, pré-requisitos e estado de planejamento. Pode se vincular a zero, uma ou mais **Matérias** cursadas em **Semestres** (por exemplo, em caso de reprovação e nova matrícula).
_Avoid_: Template de matéria, disciplina base

**Matéria**:
Unidade curricular cursada em um **Semestre**, opcionalmente vinculada a um **Item da Matriz**, com carga horária em horas, limite percentual de faltas, **Encontros**, **Avaliações**, **Faltas** e **Tarefas**.
_Avoid_: Disciplina, cadeira

**Situação da Matéria**:
Estado acadêmico de uma **Matéria**: `Em curso` ou `Em VS` enquanto ativa; ao concluir, `Aprovado`, `Aprovado via VS`, `Dispensado` (todos somam horas no progresso do **Curso**), `Reprovado por nota`, `Reprovado por falta` (entram no **CR** se tiverem nota, mas não somam horas) ou `Trancado` (não entra no **CR** nem soma horas).
_Avoid_: Status, resultado final

**Encontro**:
Bloco contínuo de aula de uma **Matéria** em um dia da semana, com horário, local e duração em horas (ex.: 2h, 4h, 6h). Blocos separados no mesmo dia contam como **Encontros** distintos.
_Avoid_: Horário (como sinônimo do bloco de aula; permitido apenas ao se referir a faixas de relógio, como `08:00–10:00` ou o rótulo `dias e horários`), slot, aula avulsa

### Frequência

**Falta**:
Registro datado de ausência em uma **Matéria**, contabilizado em horas contra o limite percentual da carga horária (padrão 25%). Exceder o limite reprova a **Matéria** por falta.
_Avoid_: Ausência, abono

### Avaliações e Desempenho

**Avaliação**:
Prova principal (ex.: P1, P2) ou atividade avaliativa de uma **Matéria**, usada no cálculo da média simples ou ponderada. Uma **Avaliação** principal pode agregar **Trabalhos** vinculados cuja pontuação soma na sua nota.
_Avoid_: Exame, nota, teste

**Trabalho**:
Atividade avaliativa que pode compor a nota de uma **Avaliação** principal específica (ex.: trabalho antes da P1 soma na P1) ou atuar como componente independente na média da **Matéria**.
_Avoid_: Atividade, entrega

**VR (Verificação de Reposição)**:
Prova substitutiva permitida uma única vez por **Matéria** quando o aluno falta a uma **Avaliação** principal, substituindo diretamente a nota daquela **Avaliação**.
_Avoid_: Segunda chamada, substitutiva

**VS (Verificação Suplementar)**:
Prova final exigida quando a média da **Matéria** fica na faixa de recuperação (padrão 4,0 a 5,9). Atingir a nota mínima na **VS** (padrão 6,0) aprova a **Matéria** fechando a nota final em 6,0.
_Avoid_: Prova final, recuperação, exame final

**CR (Coeficiente de Rendimento)**:
Média aritmética simples (escala 0–10, sem peso por carga horária) das notas finais das **Matérias** concluídas com nota, incluindo reprovações com nota e excluindo trancamentos ou dispensas sem nota.
_Avoid_: IRA, CRA, coeficiente ponderado

**CR Projetado**:
Estimativa do **CR** que combina todas as **Matérias** concluídas com a média parcial das **Matérias** do **Semestre** ativo que já possuem ao menos uma nota lançada.
_Avoid_: CR simulado, previsão de média

### Planejamento e Visualizações

**Grade Semanal**:
Visão recorrente dos **Encontros** fixos da semana (segunda a sábado) do **Semestre** ativo, destacando o dia atual.
_Avoid_: Quadro de horários, cronograma semanal

**Agenda**:
Visão cronológica em cards bento que destaca a próxima avaliação e reúne as próximas datas de **Avaliações**, **Trabalhos** e **Tarefas** do **Semestre** ativo.
_Avoid_: Calendário acadêmico, cronograma

**Tarefa**:
Item de checklist vinculado a uma **Matéria** (ex.: lista de exercícios, revisão, slides) com data opcional e status de conclusão, sem nota própria no **CR**.
_Avoid_: To-do, lembrete, pendência
