-- ============================================================
-- SIR·TECH POS · 38 · Tipo de equipo y auditoría de la orden
-- Ejecutar después de 37_permuta_equipo.sql.
--
-- - Agrega el tipo de equipo a las órdenes de reparación.
-- - Registra automáticamente los cambios de técnico, tipo,
--   marca y modelo para tener una auditoría básica.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Tipo de equipo
-- ------------------------------------------------------------
alter table public.ordenes
  add column if not exists tipo_equipo text;

alter table public.ordenes
  drop constraint if exists ordenes_tipo_equipo_check;
alter table public.ordenes
  add constraint ordenes_tipo_equipo_check
  check (
    tipo_equipo is null
    or tipo_equipo in (
      'celular', 'computador', 'tablet', 'consola',
      'periferico', 'servicio_remoto', 'generico'
    )
  );

create index if not exists ordenes_tipo_equipo_idx
  on public.ordenes (tipo_equipo);

comment on column public.ordenes.tipo_equipo is
  'Categoría del equipo recibido: celular, computador, tablet, consola, periferico, servicio_remoto o generico.';

-- ------------------------------------------------------------
-- 2. Auditoría básica de cambios de la orden
-- ------------------------------------------------------------
create table if not exists public.orden_auditoria (
  id             bigserial primary key,
  orden_id       bigint not null references public.ordenes(id) on delete cascade,
  usuario        uuid references auth.users(id) on delete set null,
  campo          text not null,
  valor_anterior text,
  valor_nuevo    text,
  creado_en      timestamptz not null default now()
);

create index if not exists orden_auditoria_orden_idx
  on public.orden_auditoria (orden_id, creado_en desc);

alter table public.orden_auditoria enable row level security;

drop policy if exists staff_orden_auditoria on public.orden_auditoria;
create policy staff_orden_auditoria on public.orden_auditoria
  for select to authenticated
  using (public.es_staff());

revoke all on public.orden_auditoria from anon;
revoke all on public.orden_auditoria from authenticated;
grant select on public.orden_auditoria to authenticated;
grant usage, select on sequence public.orden_auditoria_id_seq to authenticated;

create or replace function public.trg_auditoria_orden()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.tecnico is distinct from old.tecnico then
    insert into public.orden_auditoria (orden_id, usuario, campo, valor_anterior, valor_nuevo)
    values (new.id, auth.uid(), 'tecnico', old.tecnico, new.tecnico);
  end if;
  if new.tipo_equipo is distinct from old.tipo_equipo then
    insert into public.orden_auditoria (orden_id, usuario, campo, valor_anterior, valor_nuevo)
    values (new.id, auth.uid(), 'tipo_equipo', old.tipo_equipo, new.tipo_equipo);
  end if;
  if new.marca is distinct from old.marca then
    insert into public.orden_auditoria (orden_id, usuario, campo, valor_anterior, valor_nuevo)
    values (new.id, auth.uid(), 'marca', old.marca, new.marca);
  end if;
  if new.modelo is distinct from old.modelo then
    insert into public.orden_auditoria (orden_id, usuario, campo, valor_anterior, valor_nuevo)
    values (new.id, auth.uid(), 'modelo', old.modelo, new.modelo);
  end if;
  return null;
end $$;

revoke all on function public.trg_auditoria_orden() from public, anon, authenticated;

drop trigger if exists ordenes_auditoria on public.ordenes;
create trigger ordenes_auditoria
  after update of tecnico, tipo_equipo, marca, modelo on public.ordenes
  for each row execute function public.trg_auditoria_orden();

comment on table public.orden_auditoria is
  'Auditoría básica de cambios de técnico, tipo, marca y modelo de las órdenes.';
comment on function public.trg_auditoria_orden() is
  'Registra en orden_auditoria los cambios de técnico, tipo, marca y modelo.';

notify pgrst, 'reload schema';

commit;
