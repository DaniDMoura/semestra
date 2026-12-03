# Armazenamento 100% local-first com IndexedDB

O Semestra armazena todos os dados acadêmicos localmente no navegador usando IndexedDB, sem backend, banco de dados remoto ou autenticação. Essa escolha garante funcionamento offline completo como PWA, privacidade total dos dados do aluno e custo zero de infraestrutura, usando exportação e importação em JSON para backup e migração entre dispositivos.

## Considered Options

- **Local-first com sincronização opcional em nuvem (Supabase/Firebase)**: rejeitado para evitar complexidade de autenticação, conflitos de sincronização e custo operacional no MVP.
- **Backend completo com autenticação obrigatória**: rejeitado por quebrar o uso offline imediato e adicionar fricção no onboarding.
