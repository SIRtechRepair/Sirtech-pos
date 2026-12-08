-- ============================================================
-- SIR·TECH POS · 28 · Cierre de órdenes canceladas/no reparables
-- Ejecutar después de 27_venta_equipo_cero.sql.
--
-- Agrega:
--   * devoluciones de abonos (para que la caja y los reportes resten)
--   * cierre de la orden con diagnóstico opcional
--   * exclusión de canceladas/no reparables de la cartera y de la deuda
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Devoluciones de abonos
-- ------------------------------------------------------------
create table if not exists public.orden_devoluciones (
  id          bigserial primary key,
  orden_id    bigint not null references public.ordenes(id) on delete cascade,
  pago_id     bigint references public.pagos(id) on delete set null,
  fecha       timestamptz not null default now(),
  monto       numeric(12,2) not null check (monto > 0),
  metodo      text not null default 'efectivo'
              check (metodo in ('efectivo','nequi','transferencia','tarjeta','otro')),
  nota        text,
  usuario     uuid references auth.users(id) on delete set null,
  creado_en   timestamptz not null default now()
);

create index if not exists orden_devoluciones_orden_idx
  on public.orden_devoluciones (orden_id);
create index if not exists orden_devoluciones_fecha_idx
  on public.orden_devoluciones (fecha);
create unique index if not exists orden_devoluciones_pago_uidx
  on public.orden_devoluciones (pago_id)
  where pago_id is not null;

-- ------------------------------------------------------------
-- 2. Cierre de la orden
-- ------------------------------------------------------------
create table if not exists public.orden_cierres (
  orden_id     bigint primary key references public.ordenes(id) on delete cascade,
  estado       text not null check (estado in ('cancelado','no_reparable')),
  diagnostico  numeric(12,2) not null default 0,
  devuelto     numeric(12,2) not null default 0,
  total_final  numeric(12,2) not null default 0,
  fecha_cierre timestamptz not null default now(),
  nota         text,
  creado_en    timestamptz not null default now(),
  creado_por   uuid references auth.users(id) on delete set null
);

-- Por si una versión anterior de esta migración ya creó la tabla.
alter table public.orden_cierres
  add column if not exists fecha_cierre timestamptz not null default now();

alter table public.orden_devoluciones enable row level security;
alter table public.orden_cierres      enable row level security;

drop policy if exists staff_orden_devoluciones on public.orden_devoluciones;
create policy staff_orden_devoluciones on public.orden_devoluciones
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_orden_cierres on public.orden_cierres;
create policy staff_orden_cierres on public.orden_cierres
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

grant select, insert, update, delete on public.orden_devoluciones to authenticated;
grant select, insert, update, delete on public.orden_cierres to authenticated;
grant usage, select on sequence public.orden_devoluciones_id_seq to authenticated;
revoke all on public.orden_devoluciones from anon;
revoke all on public.orden_cierres from anon;

-- ------------------------------------------------------------
-- 3. Totales de la orden: pagado neto de devoluciones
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

  select coalesce(sum(monto), 0) into v_pagado
    from public.pagos where orden_id = new.id;
  select coalesce(sum(monto), 0) into v_devuelto
    from public.orden_devoluciones where orden_id = new.id;

  new.total           := v_total - coalesce(new.descuento, 0);
  new.costo_servicios := v_costo_serv;
  new.costo_repuestos := coalesce(new.repuestos_extra, 0) + v_costo_rep;
  new.envio           := coalesce(new.envio_extra, 0) + v_envio;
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

-- ------------------------------------------------------------
-- 4. Recalcular la orden cuando cambian las devoluciones
-- ------------------------------------------------------------
create or replace function public.trg_devolucion_recalc()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_id bigint;
begin
  v_id := coalesce(new.orden_id, old.orden_id);
  update public.ordenes set actualizado_en = now() where id = v_id;
  return null;
end $$;

drop trigger if exists devoluciones_recalc on public.orden_devoluciones;
create trigger devoluciones_recalc
  after insert or update or delete on public.orden_devoluciones
  for each row execute function public.trg_devolucion_recalc();

-- ------------------------------------------------------------
-- 5. Topes de abonos: descontar lo ya devuelto
-- ------------------------------------------------------------
create or replace function public.trg_pago_valida()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_total    numeric(12,2);
  v_otros    numeric(12,2);
  v_devuelto numeric(12,2);
begin
  select total into v_total
    from public.ordenes
   where id = new.orden_id
   for update;

  if v_total is null then
    raise exception 'Orden no encontrada';
  end if;

  select coalesce(sum(monto), 0) into v_otros
    from public.pagos
   where orden_id = new.orden_id
     and id <> coalesce(new.id, 0);

  select coalesce(sum(monto), 0) into v_devuelto
    from public.orden_devoluciones
   where orden_id = new.orden_id;

  if v_otros - v_devuelto + new.monto > v_total + 0.5 then
    raise exception 'El abono supera el total de la orden (%)', v_total;
  end if;

  return new;
end $$;

drop trigger if exists pagos_no_excede on public.pagos;
create trigger pagos_no_excede
  before insert or update of monto, orden_id on public.pagos
  for each row execute function public.trg_pago_valida();

-- ------------------------------------------------------------
-- 6. Cerrar una orden cancelada/no reparable
--    p_devolver = true  -> devuelve todos los abonos y cobra el
--                          diagnóstico aparte.
--    p_devolver = false -> aplica el abono al diagnóstico y
--                          devuelve o cobra la diferencia.
-- ------------------------------------------------------------
create or replace function public.cerrar_orden_sin_reparacion(
  p_orden_id bigint,
  p_estado text,
  p_diagnostico numeric,
  p_devolver boolean,
  p_metodo text,
  p_fecha timestamptz,
  p_nota text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_items        numeric(12,2);
  v_pagado       numeric(12,2);
  v_devuelto     numeric(12,2);
  v_neto         numeric(12,2);
  v_diag         numeric(12,2);
  v_devolver     numeric(12,2) := 0;
  v_cobrar       numeric(12,2) := 0;
  v_fecha        timestamptz := coalesce(p_fecha, now());
  v_estado       text := lower(trim(coalesce(p_estado, '')));
  v_metodo       text := coalesce(nullif(trim(p_metodo), ''), 'efectivo');
  v_nota         text := coalesce(nullif(trim(p_nota), ''), 'Cierre de orden');
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if v_estado not in ('cancelado', 'no_reparable') then
    raise exception 'Estado de cierre inválido';
  end if;

  perform 1 from public.ordenes where id = p_orden_id for update;
  if not found then
    raise exception 'Orden no encontrada';
  end if;
  if exists (select 1 from public.ordenes where id = p_orden_id and estado = 'entregado') then
    raise exception 'La orden ya fue entregada';
  end if;
  if exists (select 1 from public.orden_cierres where orden_id = p_orden_id) then
    return;
  end if;

  v_diag := greatest(coalesce(p_diagnostico, 0), 0);

  select coalesce(sum(precio_unitario * cantidad), 0) into v_items
    from public.orden_items where orden_id = p_orden_id;
  select coalesce(sum(monto), 0) into v_pagado
    from public.pagos where orden_id = p_orden_id;
  select coalesce(sum(monto), 0) into v_devuelto
    from public.orden_devoluciones where orden_id = p_orden_id;
  v_neto := v_pagado - v_devuelto;

  -- El total final se fija antes de mover dinero para que los topes
  -- de abonos validen contra el valor real del cierre.
  update public.ordenes
     set descuento = v_items - v_diag,
         estado = v_estado
   where id = p_orden_id;

  if coalesce(p_devolver, false) then
    -- Devolver todo lo abonado y cobrar el diagnóstico aparte.
    if v_neto > 0.5 then
      insert into public.orden_devoluciones
        (orden_id, pago_id, fecha, monto, metodo, nota, usuario)
      values
        (p_orden_id, null, v_fecha, v_neto, v_metodo,
         v_nota || ' · devolución de abonos', auth.uid());
      v_devolver := v_neto;
    end if;

    if v_diag > 0.5 then
      insert into public.pagos
        (orden_id, fecha, monto, metodo, nota, usuario)
      values
        (p_orden_id, v_fecha, v_diag, v_metodo,
         v_nota || ' · diagnóstico', auth.uid());
      v_cobrar := v_diag;
    end if;
  else
    -- Aplicar el abono al diagnóstico y mover solo la diferencia.
    if v_neto > v_diag + 0.5 then
      v_devolver := v_neto - v_diag;
      insert into public.orden_devoluciones
        (orden_id, pago_id, fecha, monto, metodo, nota, usuario)
      values
        (p_orden_id, null, v_fecha, v_devolver, v_metodo,
         v_nota || ' · devolución del excedente', auth.uid());
    elsif v_neto < v_diag - 0.5 then
      v_cobrar := v_diag - v_neto;
      insert into public.pagos
        (orden_id, fecha, monto, metodo, nota, usuario)
      values
        (p_orden_id, v_fecha, v_cobrar, v_metodo,
         v_nota || ' · diagnóstico', auth.uid());
    end if;
  end if;

  insert into public.orden_cierres
    (orden_id, estado, diagnostico, devuelto, total_final,
     fecha_cierre, nota, creado_por)
  values
    (p_orden_id, v_estado, v_diag, v_devuelto + v_devolver, v_diag,
     v_fecha, v_nota, auth.uid());
end $$;

revoke all on function public.cerrar_orden_sin_reparacion(bigint, text, numeric, boolean, text, timestamptz, text) from public, anon;
grant execute on function public.cerrar_orden_sin_reparacion(bigint, text, numeric, boolean, text, timestamptz, text) to authenticated;

-- ------------------------------------------------------------
-- 7. Clientes: las cerradas solo aportan el diagnóstico final
-- ------------------------------------------------------------
create or replace function public.resumen_clientes()
returns table (
  id bigint,
  nombre text,
  telefono text,
  telefono_norm text,
  creado_en timestamptz,
  ordenes bigint,
  total numeric,
  saldo numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  select c.id,
         c.nombre,
         c.telefono,
         c.telefono_norm,
         c.creado_en,
         count(o.id)::bigint,
         coalesce(sum(
           case
             when o.estado in ('cancelado', 'no_reparable')
               then coalesce(oc.total_final, 0)
             else o.total
           end
         ), 0)::numeric,
         coalesce(sum(
           case
             when o.estado in ('cancelado', 'no_reparable')
               then 0
             else o.saldo
           end
         ), 0)::numeric
    from public.clientes c
    left join public.ordenes o on o.cliente_id = c.id
    left join public.orden_cierres oc on oc.orden_id = o.id
   group by c.id
   order by c.nombre;
$$;

grant execute on function public.resumen_clientes() to authenticated;
revoke all on function public.resumen_clientes() from anon;

-- ------------------------------------------------------------
-- 8. Cartera: fuera canceladas y no reparables
-- ------------------------------------------------------------
create or replace view public.v_cartera
with (security_invoker = true) as
select o.id,
       o.numero,
       o.cliente_id,
       c.nombre   as cliente,
       c.telefono,
       o.equipo,
       o.estado,
       o.total,
       o.pagado,
       o.saldo,
       o.fecha_recibido,
       o.fecha_prometida
  from public.ordenes o
  left join public.clientes c on c.id = o.cliente_id
 where o.saldo > 0.5
   and o.estado not in ('cancelado', 'no_reparable');

grant select on public.v_cartera to authenticated;
revoke all on public.v_cartera from anon;

notify pgrst, 'reload schema';

commit;
