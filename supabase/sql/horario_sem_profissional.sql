-- Agendamento "sem preferência de profissional" não pode lotar o horário além da equipe.
-- O índice agendamentos_horario_unico (profissional_id, data, horario) não pega profissional nulo
-- (null nunca colide com null). Regra: um horário comporta no máximo 1 agendamento ativo
-- (não cancelado) por profissional ativa da unidade, com ou sem profissional escolhida.
-- Parte da versão em produção (inclui a atualização do nome do cliente).
begin;

create or replace function public.criar_agendamento_publico(
  p_slug text, p_nome text, p_telefone text, p_email text,
  p_servico_id uuid, p_profissional_id uuid, p_data date, p_horario time, p_observacoes text
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_clinica uuid;
  v_cliente uuid;
  v_agendamento uuid;
begin
  select id into v_clinica from public.clinicas where slug = p_slug;
  if v_clinica is null then
    raise exception 'clinica_nao_encontrada';
  end if;

  if not exists (select 1 from public.servicos where id = p_servico_id and clinica_id = v_clinica) then
    raise exception 'servico_invalido';
  end if;

  if p_profissional_id is not null and not exists (
    select 1 from public.profissionais where id = p_profissional_id and clinica_id = v_clinica
  ) then
    raise exception 'profissional_invalido';
  end if;

  -- Fila por horário: dois pedidos simultâneos no mesmo horário não passam juntos pela contagem.
  perform pg_advisory_xact_lock(hashtext(v_clinica::text || p_data::text || p_horario::text));

  if (select count(*) from public.agendamentos
      where clinica_id = v_clinica and data_agendamento = p_data and horario = p_horario
        and status <> 'cancelado')
     >= (select count(*) from public.profissionais where clinica_id = v_clinica and status = 'ativo') then
    raise exception 'horario_ocupado';
  end if;

  select id into v_cliente from public.clientes
  where telefone = p_telefone and clinica_id = v_clinica
  limit 1;

  if v_cliente is null then
    insert into public.clientes (clinica_id, nome, telefone, email)
    values (v_clinica, p_nome, p_telefone, nullif(p_email, ''))
    returning id into v_cliente;
  else
    update public.clientes set nome = p_nome where id = v_cliente;
  end if;

  insert into public.agendamentos (clinica_id, cliente_id, servico_id, profissional_id, data_agendamento, horario, observacoes)
  values (v_clinica, v_cliente, p_servico_id, p_profissional_id, p_data, p_horario, p_observacoes)
  returning id into v_agendamento;

  return v_agendamento;
exception
  when unique_violation then
    raise exception 'horario_ocupado';
end;
$$;

commit;
