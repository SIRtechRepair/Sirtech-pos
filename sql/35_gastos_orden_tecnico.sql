-- ============================================================
-- SIR·TECH POS · 35 · Gastos de la orden y pago al técnico
-- Ejecutar después de 34_catalogo_piezas_iphone.sql.
--
-- - Agrega el pago del técnico a la orden.
-- - Saca los gastos y envíos que estaban dentro de cada servicio
--   y los pasa a una sección de gastos de la orden.
-- - Mantiene la ganancia de las órdenes existentes.
-- - Los gastos solo afectan la ganancia; no generan caja.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Pago al técnico
-- ------------------------------------------------------------
alter table public.ordenes
  add column if not exists pago_tecnico numeric(12,2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.ordenes'::regclass
       and conname = 'ordenes_pago_tecnico_chk'
  ) then
    alter table public.ordenes
      add constraint ordenes_pago_tecnico_chk
      check (
        pago_tecnico >= 0
        and (
          pago_tecnico = 0
          or (tecnico is not null and upper(trim(tecnico)) <> 'SNEIDER')
        )
      );
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. Gastos de la orden
-- ------------------------------------------------------------
create table if not exists public.orden_gastos (
  id          bigserial primary key,
  orden_id    bigint not null references public.ordenes(id) on delete cascade,
  tipo        text not null default 'otro'
              check (tipo in ('envio','otro')),
  descripcion text not null,
  monto       numeric(12,2) not null default 0 check (monto >= 0),
  creado_en   timestamptz not null default now()
);

create index if not exists orden_gastos_orden_idx
  on public.orden_gastos (orden_id);

alter table public.orden_gastos enable row level security;

drop policy if exists staff_orden_gastos on public.orden_gastos;
create policy staff_orden_gastos on public.orden_gastos
  for all to authenticated
  using (public.es_staff())
  with check (public.es_staff());

grant select, insert, update, delete on public.orden_gastos to authenticated;
revoke all on public.orden_gastos from anon;
grant usage, select on sequence public.orden_gastos_id_seq to authenticated;

-- ------------------------------------------------------------
-- 3. Totales de la orden con gastos y pago al técnico
-- ------------------------------------------------------------
create or replace function public.trg_orden_calc()
returns trigger
language plpgsql
as $$
declare
  v_total        numeric(12,2);
  v_costo_serv   numeric(12,2);
  v_costo_rep    numeric(12,2);
  v_envio        numeric(12,2);
  v_gasto_envio  numeric(12,2);
  v_gasto_otros  numeric(12,2);
  v_pagado       numeric(12,2);
  v_devuelto     numeric(12,2);
begin
  select coalesce(sum(precio_unitario * cantidad), 0),
         coalesce(sum(costo_unitario) filter (where tipo = 'servicio'), 0),
         coalesce(sum(costo_unitario * cantidad) filter (where tipo = 'repuesto'), 0)
           + coalesce(sum(costo_repuestos), 0),
         coalesce(sum(envio), 0)
    into v_total, v_costo_serv, v_costo_rep, v_envio
    from public.orden_items
   where orden_id = new.id;

  select coalesce(sum(monto) filter (where tipo = 'envio'), 0),
         coalesce(sum(monto) filter (where tipo = 'otro'), 0)
    into v_gasto_envio, v_gasto_otros
    from public.orden_gastos
   where orden_id = new.id;

  select coalesce(sum(monto), 0) into v_pagado
    from public.pagos where orden_id = new.id;
  select coalesce(sum(monto), 0) into v_devuelto
    from public.orden_devoluciones where orden_id = new.id;

  new.total           := v_total - coalesce(new.descuento, 0);
  new.costo_servicios := v_costo_serv;
  new.costo_repuestos := coalesce(new.repuestos_extra, 0) + v_costo_rep;
  new.envio           := coalesce(new.envio_extra, 0) + v_envio + v_gasto_envio;
  new.gastos          := coalesce(new.pago_tecnico, 0) + v_gasto_otros;
  new.pagado          := v_pagado - v_devuelto;
  new.saldo           := new.total - new.pagado;

  if new.estado = 'entregado' then
    if new.saldo > 0.5 then
      raise exception 'No se puede entregar la orden %: tiene un saldo pendiente de $%',
        new.numero, to_char(new.saldo, 'FM999G999G999G990');
    end if;
    if new.fecha_entregado is null then
      new.fecha_entregado := now();
    end if;
    if new.garantia_dias > 0 and new.garantia_hasta is null then
      new.garantia_hasta := (new.fecha_entregado at time zone 'America/Bogota')::date + new.garantia_dias;
    end if;
  end if;

  new.actualizado_en := now();
  return new;
end $$;

drop trigger if exists ordenes_calc on public.ordenes;
create trigger ordenes_calc
  before insert or update on public.ordenes
  for each row execute function public.trg_orden_calc();

-- Recalcular la orden cuando cambian sus gastos.
drop trigger if exists gastos_recalc on public.orden_gastos;
create trigger gastos_recalc
  after insert or update or delete on public.orden_gastos
  for each row execute function public.trg_recalcular_orden();

-- ------------------------------------------------------------
-- 4. Migrar gastos y envíos históricos
-- ------------------------------------------------------------
do $$
declare
  v_primera boolean;
begin
  select not exists (
    select 1 from public.migraciones
     where clave = '35_gastos_orden_tecnico'
  ) into v_primera;

  if not v_primera then
    return;
  end if;

  -- Mientras se migran los datos, evitar que el trigger de gastos
  -- recalcule la orden y sobrescriba el valor viejo de ordenes.gastos
  -- antes de copiarlo.
  execute 'alter table public.orden_gastos disable trigger gastos_recalc';

  -- Gastos que estaban en cada servicio.
  insert into public.orden_gastos (orden_id, tipo, descripcion, monto)
  select oi.orden_id,
         'otro',
         'Gastos de servicio: ' || oi.descripcion,
         oi.costo_unitario
    from public.orden_items oi
   where oi.tipo = 'servicio'
     and oi.costo_unitario > 0;

  -- Envíos que estaban en cada ítem (servicio o repuesto).
  insert into public.orden_gastos (orden_id, tipo, descripcion, monto)
  select oi.orden_id,
         'envio',
         'Envío: ' || oi.descripcion,
         oi.envio
    from public.orden_items oi
   where oi.envio > 0;

  -- Envío adicional de la cabecera.
  insert into public.orden_gastos (orden_id, tipo, descripcion, monto)
  select o.id, 'envio', 'Envío adicional', o.envio_extra
    from public.ordenes o
   where o.envio_extra > 0;

  -- Gastos generales que ya existían en la cabecera.
  insert into public.orden_gastos (orden_id, tipo, descripcion, monto)
  select o.id, 'otro', 'Gastos anteriores', o.gastos
    from public.ordenes o
   where o.gastos > 0;

  -- Dejar los servicios solo con repuesto.
  update public.orden_items
     set costo_unitario = case when tipo = 'servicio' then 0 else costo_unitario end,
         envio = 0
   where (tipo = 'servicio' and costo_unitario <> 0)
      or envio <> 0;

  -- Limpiar los campos viejos de la cabecera y recalcular.
  update public.ordenes
     set envio_extra = 0,
         gastos = 0,
         actualizado_en = now()
   where envio_extra <> 0
      or gastos <> 0;

  execute 'alter table public.orden_gastos enable trigger gastos_recalc';

  update public.ordenes o
     set actualizado_en = now()
   where exists (
     select 1 from public.orden_gastos g where g.orden_id = o.id
   );

  -- Normalizar los nombres de técnicos que ya existen.
  update public.ordenes
     set tecnico = case upper(trim(tecnico))
                     when 'SNEIDER' then 'Sneider'
                     when 'FELIPE'  then 'Felipe'
                     when 'DIMARIA' then 'Dimaria'
                     when 'IVAN'    then 'Ivan'
                     when 'ELIU'    then 'Eliu'
                     when 'ARMANDO' then 'Armando'
                     else tecnico
                   end
   where tecnico is not null
     and trim(tecnico) <> '';

  insert into public.migraciones (clave)
  values ('35_gastos_orden_tecnico')
  on conflict do nothing;
end $$;

-- ------------------------------------------------------------
-- 5. Documentación
-- ------------------------------------------------------------
comment on column public.ordenes.pago_tecnico is
  'Pago al técnico de la orden. Solo aplica a técnicos distintos de Sneider.';
comment on table public.orden_gastos is
  'Gastos de la orden: envíos y otros gastos. No incluye repuestos ni pago al técnico.';
comment on function public.trg_orden_calc() is
  'Calcula totales, repuestos, envíos, gastos, pago al técnico, pagado y saldo.';

notify pgrst, 'reload schema';

commit;
