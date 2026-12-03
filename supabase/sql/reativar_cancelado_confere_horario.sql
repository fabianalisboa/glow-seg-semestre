-- Reativar agendamento cancelado (ou mudar data/horário/serviço/profissional) passa pela
-- mesma conferência de vaga do horário que a página pública usa.
-- Antes: o admin tirava um agendamento de "cancelado" e o horário podia lotar além da equipe.
-- Agora: se não couber, o UPDATE é recusado com horario_ocupado e o status fica como estava.
begin;

-- Conferência única: cada agendamento ativo do horário cabe numa profissional diferente?
create or replace function public.horario_tem_vaga(p_clinica uuid, p_data date, p_horario time)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  v_candidatas jsonb;
begin
  select coalesce(jsonb_agg(c order by jsonb_array_length(c)), '[]'::jsonb) into v_candidatas
  from (
    select case
      when a.profissional_id is not null then jsonb_build_array(a.profissional_id)
      else coalesce((
        select jsonb_agg(p.id) from public.profissionais p
        where p.clinica_id = p_clinica and p.status = 'ativo' and a.servico_id = any (p.servico_ids)
      ), '[]'::jsonb)
    end as c
    from public.agendamentos a
    where a.clinica_id = p_clinica and a.data_agendamento = p_data and a.horario = p_horario
      and a.status <> 'cancelado'
  ) x
  where c <> '[]'::jsonb;  -- agendamento de serviço sem profissional não trava o horário

  return public.horario_comporta(v_candidatas);
end;
$$;

revoke execute on function public.horario_tem_vaga(uuid, date, time) from public, anon, authenticated;

-- Página pública passa a usar a conferência única.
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

  if not public.horario_tem_vaga(v_clinica, p_data, p_horario) then
    raise exception 'horario_ocupado';  -- desfaz o insert acima
  end if;

  return v_agendamento;
exception
  when unique_violation then
    raise exception 'horario_ocupado';
end;
$$;

-- Admin: reativar cancelado ou mexer no horário confere a vaga.
create or replace function public.conferir_vaga_ao_alterar()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.clinica_id::text || new.data_agendamento::text || new.horario::text));
  if not public.horario_tem_vaga(new.clinica_id, new.data_agendamento, new.horario) then
    raise exception 'horario_ocupado';
  end if;
  return null;
end;
$$;

drop trigger if exists conferir_vaga_ao_alterar on public.agendamentos;
create trigger conferir_vaga_ao_alterar
  after update on public.agendamentos
  for each row
  when (new.status <> 'cancelado' and (
    old.status = 'cancelado'
    or new.data_agendamento is distinct from old.data_agendamento
    or new.horario is distinct from old.horario
    or new.servico_id is distinct from old.servico_id
    or new.profissional_id is distinct from old.profissional_id))
  execute function public.conferir_vaga_ao_alterar();

commit;
