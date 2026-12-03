-- Limite do horário por serviço (corrige o "sem preferência").
-- Antes: o horário aceitava tantos agendamentos quanto profissionais ativas da unidade,
-- sem olhar quem faz cada serviço (ex.: 3 hidratações às 9h com só 1 cabeleireira).
-- Agora: depois de gravar, confere se cada agendamento do horário cabe numa profissional
-- diferente — o com profissional escolhida fica com ela; o "sem preferência" precisa de
-- uma profissional ativa que faça o serviço. Não coube: desfaz e devolve horario_ocupado.
-- Serviço que nenhuma profissional ativa faz: recusa com servico_sem_profissional.
begin;

-- Tenta dar uma profissional distinta a cada agendamento (lista de candidatas por agendamento).
-- ponytail: busca por tentativa e erro; ok para os poucos agendamentos de um mesmo horário.
create or replace function public.horario_comporta(p_candidatas jsonb, p_usadas text[] default '{}')
returns boolean
language plpgsql immutable set search_path = public
as $$
declare
  c text;
begin
  if jsonb_array_length(p_candidatas) = 0 then
    return true;
  end if;
  for c in select jsonb_array_elements_text(p_candidatas -> 0) loop
    if not c = any (p_usadas) and public.horario_comporta(p_candidatas - 0, p_usadas || c) then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

revoke execute on function public.horario_comporta(jsonb, text[]) from public, anon, authenticated;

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
  v_candidatas jsonb;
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

  if p_profissional_id is not null and not exists (
    select 1 from public.profissionais where id = p_profissional_id and p_servico_id = any (servico_ids)
  ) then
    raise exception 'profissional_nao_faz_servico';
  end if;

  if p_profissional_id is null and not exists (
    select 1 from public.profissionais
    where clinica_id = v_clinica and status = 'ativo' and p_servico_id = any (servico_ids)
  ) then
    raise exception 'servico_sem_profissional';
  end if;

  -- Fila por horário: dois pedidos simultâneos no mesmo horário não passam juntos pela conferência.
  perform pg_advisory_xact_lock(hashtext(v_clinica::text || p_data::text || p_horario::text));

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

  -- Candidatas de cada agendamento do horário (o novo incluído), menos opções primeiro.
  select coalesce(jsonb_agg(c order by jsonb_array_length(c)), '[]'::jsonb) into v_candidatas
  from (
    select case
      when a.profissional_id is not null then jsonb_build_array(a.profissional_id)
      else coalesce((
        select jsonb_agg(p.id) from public.profissionais p
        where p.clinica_id = v_clinica and p.status = 'ativo' and a.servico_id = any (p.servico_ids)
      ), '[]'::jsonb)
    end as c
    from public.agendamentos a
    where a.clinica_id = v_clinica and a.data_agendamento = p_data and a.horario = p_horario
      and a.status <> 'cancelado'
  ) x
  where c <> '[]'::jsonb;  -- agendamento antigo de serviço sem profissional não trava o horário

  if not public.horario_comporta(v_candidatas) then
    raise exception 'horario_ocupado';  -- desfaz o insert acima
  end if;

  return v_agendamento;
exception
  when unique_violation then
    raise exception 'horario_ocupado';
end;
$$;

commit;
