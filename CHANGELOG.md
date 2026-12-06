# Changelog

Histórico de alterações do Glow Beauty.

---

## [06/12/2026 - 16:29:57] Limpeza da raiz do repositório (✅ Completo)
- **Descrição:** removidos `banco_glow_beauty.sql` (cópia antiga do schema, sem referências; a versão atual é `database/glow_beauty.sql`) e `fabiana.jpg` da raiz (não usado; o site carrega `public/fabiana.jpg`). Arquivos movidos para as pastas certas: `database-schema.png` e os arquivos do TCC (`tcc_fabiana_glow_beauty.svg` e `.excalidraw`) para `diagrams/`; `APRESENTACAO.md` para `docs/apresentacao/`, com a referência no guia de preenchimento atualizada. Pendente: decidir qual das duas documentações técnicas manter (`TECHNICAL_DOCS.md` ou `DOCUMENTACAO_TECNICA.md`).
- **Arquivos:** banco_glow_beauty.sql, fabiana.jpg (removidos); database-schema.png, tcc_fabiana_glow_beauty.svg, tcc_fabiana_glow_beauty.excalidraw, APRESENTACAO.md (movidos); docs/apresentacao/PITCH-SATHON-guia-de-preenchimento.md

---

## [02/12/2026 - 19:45:15] Horário sem profissional não lota além da equipe (✅ Completo)
- **Descrição:** agendamento público "sem preferência de profissional" passava sempre, porque o índice único (profissional_id, data, horario) não compara nulos. Agora `criar_agendamento_publico` só aceita um agendamento se o horário tiver menos agendamentos ativos (não cancelados) que profissionais ativas da unidade, com trava por horário contra envios simultâneos. Acima disso devolve `horario_ocupado` (mesma mensagem na tela). Já aplicado no banco e testado com rollback: 6 aceitos e o 7º bloqueado com 6 profissionais. Limite: compara só o horário de início, não a duração do serviço.
- **Arquivos:** supabase/sql/horario_sem_profissional.sql
