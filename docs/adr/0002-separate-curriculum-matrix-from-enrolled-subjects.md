# Separar Matriz Curricular de Matérias cursadas

Na v1.1, o catálogo estrutural do curso (**Matriz Curricular**, dividido em **Períodos** e optativas com **Itens da Matriz**, pré-requisitos e estado de planejamento) é modelado como entidade separada das **Matérias** cursadas em cada **Semestre**, vinculadas por ID. Isso permite que um mesmo **Item da Matriz** se relacione a zero, uma ou mais **Matérias** (por exemplo, em reprovações e novas matrículas), viabiliza a exportação limpa da matriz para compartilhar com colegas sem vazar notas ou faltas pessoais, e permite que a matriz seja gerada automaticamente a partir dos semestres existentes e substituída depois por uma importação oficial sem perder histórico.

## Considered Options

- **Entidade única `Matéria` (com `semestreId` opcional)**: rejeitado porque reprovações com nova matrícula criam conflito de identidade (qual instância representa o pré-requisito ou o card do período?), além de acoplar o catálogo compartilhável aos dados privados de avaliação e frequência.
