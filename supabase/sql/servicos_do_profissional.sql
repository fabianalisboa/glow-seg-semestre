-- Vincula profissional aos serviços que ela faz.
-- Antes: a página pública listava todas as profissionais para qualquer serviço
-- (ex.: Hidratação Capilar com a maquiadora). Agora só aparece quem faz o serviço.
-- Profissional sem nenhum serviço marcado não aparece na escolha da página pública.
begin;

alter table public.profissionais
  add column if not exists servico_ids uuid[] not null default '{}';

-- Carga inicial a partir da especialidade cadastrada (ajustável na tela Profissionais).
update public.profissionais p
set servico_ids = coalesce((
  select array_agg(s.id) from public.servicos s
  where s.clinica_id = p.clinica_id and s.nome = any (case p.especialidade
    when 'Esteticista Facial'      then array['Limpeza de Pele Profunda','Drenagem Linfática Facial','Peeling Químico','Preenchimento labial']
    when 'Extensão de Cílios'      then array['Extensão de Cílios Fio a Fio']
    when 'Cabeleireira'            then array['Hidratação Capilar','Pacote Noiva Completo']
    when 'Coloração e Tratamentos' then array['Hidratação Capilar']
    when 'Massagista e Corporal'   then array['Massagem Relaxante Corporal']
    when 'Maquiadora'              then array['Pacote Noiva Completo']
    when 'Design de Sobrancelhas'  then array['Design de Sobrancelhas','Micropigmentação de Lábios']
    else array[]::text[] end)
), '{}')
where servico_ids = '{}';

-- Página pública: cada profissional leva a lista de serviços que faz.
create or replace function public.agendamento_publico_dados(p_slug text)
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'servicos', coalesce((
      select json_agg(json_build_object('id', s.id, 'nome', s.nome, 'valor', s.valor, 'duracao_minutos', s.duracao_minutos))
      from public.servicos s
      join public.clinicas c on c.id = s.clinica_id
      where c.slug = p_slug and s.status = 'ativo'
    ), '[]'::json),
    'profissionais', coalesce((
      select json_agg(json_build_object('id', p.id, 'nome', p.nome, 'servico_ids', p.servico_ids))
      from public.profissionais p
      join public.clinicas c on c.id = p.clinica_id
      where c.slug = p_slug and p.status = 'ativo'
    ), '[]'::json)
  )
$$;

-- Criar agendamento: barra profissional que não faz o serviço (mesmo chamando a função direto).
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
