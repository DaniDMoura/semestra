# Importação de Matriz Curricular via prompt copiável (BYO Chatbot)

Para permitir que o aluno monte sua **Matriz Curricular** completa a partir do PDF do curso sem depender de backend, chaves de API ou custos de inferência (mantendo o ADR-0001), a importação com IA fornece um prompt pronto com o esquema JSON esperado para o usuário colar em qualquer chatbot externo junto do PDF e, em seguida, colar ou enviar o JSON gerado de volta no Semestra. O mesmo esquema JSON é usado na exportação da matriz para compartilhamento entre alunos da mesma turma.

## Considered Options

- **Backend proxy chamando API da OpenAI/Anthropic**: rejeitado por introduzir custo operacional recorrente, autenticação/rate-limiting e envio de documentos do aluno a um servidor intermediário, quebrando a arquitetura 100% local-first.
- **Parser local de PDF no navegador**: rejeitado porque grades curriculares variam drasticamente em layout entre universidades brasileiras, gerando manutenção frágil e baixa precisão para extrair pré-requisitos.
