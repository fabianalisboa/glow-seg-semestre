# Changelog

Histórico de alterações do Glow Beauty.

---

## [02/12/2026 - 19:45:15] Horário sem profissional não lota além da equipe (✅ Completo)
- **Descrição:** agendamento público "sem preferência de profissional" passava sempre, porque o índice único (profissional_id, data, horario) não compara nulos. Agora `criar_agendamento_publico` só aceita um agendamento se o horário tiver menos agendamentos ativos (não cancelados) que profissionais ativas da unidade, com trava por horário contra envios simultâneos. Acima disso devolve `horario_ocupado` (mesma mensagem na tela). Já aplicado no banco e testado com rollback: 6 aceitos e o 7º bloqueado com 6 profissionais. Limite: compara só o horário de início, não a duração do serviço.
- **Arquivos:** supabase/sql/horario_sem_profissional.sql
