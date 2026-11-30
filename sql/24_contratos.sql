-- ============================================================
-- SIR·TECH POS · 24 · Contratos de equipos
-- Ejecutar después de 23_endurecimiento.sql.
--
-- Guarda una copia del contrato emitido para poder descargarlo
-- de nuevo aunque se recargue la página o se edite la venta.
-- ============================================================

begin;

create table if not exists public.equipo_contratos (
  id          bigserial primary key,
  venta_id    bigint not null unique references public.equipo_ventas(id) on delete cascade,
  numero      text not null unique,
  datos       jsonb not null,
  creado_por  uuid references auth.users(id) on delete set null,
  creado_en   timestamptz not null default now()
);

create index if not exists equipo_contratos_venta_idx
  on public.equipo_contratos (venta_id);

alter table public.equipo_contratos enable row level security;

drop policy if exists contrato_eq_select on public.equipo_contratos;
create policy contrato_eq_select on public.equipo_contratos
  for select to authenticated
  using (public.es_staff());

drop policy if exists contrato_eq_insert on public.equipo_contratos;
create policy contrato_eq_insert on public.equipo_contratos
  for insert to authenticated
  with check (public.es_staff());

grant select, insert on public.equipo_contratos to authenticated;
grant usage, select on sequence public.equipo_contratos_id_seq to authenticated;
revoke all on public.equipo_contratos from anon;

-- Genera el número CT-AAAA-#### a partir del número de venta,
-- guarda la foto del contrato y devuelve el número oficial.
create or replace function public.guardar_contrato_equipo(
  p_venta_id bigint,
  p_datos jsonb
)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  v_numero        text;
  v_fecha         timestamptz;
  v_venta_numero  integer;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  select numero, fecha
    into v_venta_numero, v_fecha
    from public.equipo_ventas
   where id = p_venta_id
   for update;

  if v_venta_numero is null then
    raise exception 'Venta no encontrada';
  end if;

  select numero
    into v_numero
    from public.equipo_contratos
   where venta_id = p_venta_id;

  if v_numero is not null then
    return v_numero;
  end if;

  v_numero := 'CT-'
              || to_char(v_fecha at time zone 'America/Bogota', 'YYYY')
              || '-'
              || lpad(v_venta_numero::text, 4, '0');

  insert into public.equipo_contratos (venta_id, numero, datos, creado_por)
  values (
    p_venta_id,
    v_numero,
    jsonb_set(coalesce(p_datos, '{}'::jsonb), '{numero}', to_jsonb(v_numero), true),
    auth.uid()
  );

  return v_numero;

exception
  when unique_violation then
    select numero
      into v_numero
      from public.equipo_contratos
     where venta_id = p_venta_id;

    if v_numero is null then
      raise;
    end if;

    return v_numero;
end $$;

revoke all on function public.guardar_contrato_equipo(bigint, jsonb) from public, anon;
grant execute on function public.guardar_contrato_equipo(bigint, jsonb) to authenticated;

notify pgrst, 'reload schema';

commit;
