-- ============================================================
-- SIR·TECH POS · 37 · Equipo recibido en parte de pago
--
-- Ejecutar después de 36_estado_equipos_gastos_venta.sql.
--
-- Registra en una sola transacción la venta y el equipo recibido
-- como parte de la cuota inicial. El equipo recibido entra al
-- inventario con los datos capturados en el panel de permuta.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Método de pago para la permuta
-- ------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select conname
      from pg_constraint
     where conrelid = 'public.equipo_pagos'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%metodo%'
  loop
    execute format('alter table public.equipo_pagos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.equipo_pagos
  add constraint equipo_pagos_metodo_check
  check (metodo in ('efectivo', 'transferencia', 'tarjeta', 'nequi', 'otro', 'permuta'));

-- ------------------------------------------------------------
-- 2. Datos de la cuota inicial y del equipo recibido
-- ------------------------------------------------------------
alter table public.equipo_ventas
  add column if not exists permuta_unidad_id bigint
    references public.equipos_unidades(id) on delete set null,
  add column if not exists inicial_detalle jsonb not null default '{}'::jsonb;

-- ------------------------------------------------------------
-- 3. Crear venta + equipo recibido en una transacción
-- ------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.crear_venta_equipo_base(jsonb,jsonb,jsonb)') is null then
    alter function public.crear_venta_equipo(jsonb, jsonb, jsonb)
      rename to crear_venta_equipo_base;
  end if;
end $$;

revoke all on function public.crear_venta_equipo_base(jsonb, jsonb, jsonb)
  from public, anon, authenticated;

create or replace function public.crear_venta_equipo(
  p_venta jsonb,
  p_pagos jsonb,
  p_agregados jsonb
)
returns bigint
language plpgsql
security definer set search_path = public
as $$
declare
  v_venta          bigint;
  v_permuta        jsonb;
  v_unidad         jsonb;
  v_unidad_id      bigint;
  v_inicial_detalle jsonb;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  v_permuta := p_venta->'permuta';
  if v_permuta is not null and jsonb_typeof(v_permuta) <> 'null' then
    if jsonb_typeof(v_permuta) <> 'object' or not (v_permuta ? 'unidad') then
      raise exception 'Datos del equipo en parte de pago incompletos';
    end if;
    -- El id nunca se toma del cliente: el equipo recibido siempre se inserta.
    v_unidad := (v_permuta->'unidad') - 'id';
    v_unidad_id := public.guardar_equipo_unidad(
      v_unidad,
      coalesce(v_permuta->'gastos', '[]'::jsonb)
    );
  end if;

  v_venta := public.crear_venta_equipo_base(p_venta, p_pagos, p_agregados);

  v_inicial_detalle := case
    when p_venta ? 'inicial_detalle'
     and jsonb_typeof(p_venta->'inicial_detalle') = 'object'
    then p_venta->'inicial_detalle'
    else '{}'::jsonb
  end;
  if v_unidad_id is not null then
    v_inicial_detalle := v_inicial_detalle || jsonb_build_object('unidad_id', v_unidad_id);
  end if;

  update public.equipo_ventas
     set inicial_detalle = v_inicial_detalle,
         permuta_unidad_id = v_unidad_id
   where id = v_venta;

  return v_venta;
end $$;

revoke all on function public.crear_venta_equipo(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.crear_venta_equipo(jsonb, jsonb, jsonb) to authenticated;

-- ------------------------------------------------------------
-- 4. Vista de ventas con los nuevos datos
-- ------------------------------------------------------------
drop view if exists public.v_equipo_ventas;
create view public.v_equipo_ventas
with (security_invoker = true) as
select v.*,
       c.telefono as cliente_telefono,
       case when v.saldo > 0.5 then 'por_pagar' else 'pagada' end as estado_pago_calc,
       (select count(*) from public.equipo_cuotas c2
         where c2.venta_id = v.id and c2.estado <> 'pagada') as cuotas_pendientes,
       exists (
         select 1 from public.equipo_cuotas c3
          where c3.venta_id = v.id
            and c3.estado <> 'pagada'
            and c3.fecha_vencimiento < (now() at time zone 'America/Bogota')::date
       ) as en_mora,
       coalesce((
         select max(((now() at time zone 'America/Bogota')::date - c4.fecha_vencimiento))
           from public.equipo_cuotas c4
          where c4.venta_id = v.id
            and c4.estado <> 'pagada'
            and c4.fecha_vencimiento < (now() at time zone 'America/Bogota')::date
       ), 0) as dias_mora
  from public.equipo_ventas v
  left join public.clientes c on c.id = v.cliente_id;

grant select on public.v_equipo_ventas to authenticated;
revoke all on public.v_equipo_ventas from anon;

comment on column public.equipo_ventas.inicial_detalle is
  'Forma de la cuota inicial: efectivo, equipo o mixto, con valores y datos del equipo recibido.';
comment on column public.equipo_ventas.permuta_unidad_id is
  'Unidad de inventario recibida como parte de pago de esta venta.';
comment on function public.crear_venta_equipo(jsonb, jsonb, jsonb) is
  'Registra la venta; si viene permuta, crea también el equipo recibido en inventario.';

notify pgrst, 'reload schema';

commit;
