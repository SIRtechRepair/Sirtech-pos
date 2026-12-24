-- ============================================================
-- SIR·TECH POS · 36 · Estado automático de equipos y gastos de venta
--
-- Ejecutar después de 35_gastos_orden_tecnico.sql.
--
-- Reglas:
--   * Venta con saldo pendiente -> unidad "por_pagar".
--   * Venta pagada o de contado -> unidad "vendido".
--   * Al eliminar la venta -> unidad "disponible".
--   * Si se elimina un pago y vuelve a haber saldo -> "por_pagar".
--   * Aplica a todos los equipos, sin importar origen.
--
-- También guarda el desglose de gastos editable de cada venta.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Estados permitidos en el inventario
-- ------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select conname
      from pg_constraint
     where conrelid = 'public.equipos_unidades'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%estado%'
  loop
    execute format('alter table public.equipos_unidades drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.equipos_unidades
  add constraint equipos_unidades_estado_check
  check (estado in (
    'disponible', 'en_reparacion', 'consignacion',
    'vendido', 'por_pagar', 'garantia', 'devuelto'
  ));

-- ------------------------------------------------------------
-- 2. Desglose editable de gastos de la venta
-- ------------------------------------------------------------
alter table public.equipo_ventas
  add column if not exists gastos_detalle jsonb not null default '[]'::jsonb;

-- ------------------------------------------------------------
-- 3. Estado automático de la unidad según la venta y sus pagos
-- ------------------------------------------------------------
create or replace function public.trg_equipo_venta_estado_unidad()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_estado text;
begin
  -- Si se elimina la venta, la unidad vuelve a estar disponible.
  if tg_op = 'DELETE' then
    if old.unidad_id is not null then
      update public.equipos_unidades
         set estado = 'disponible',
             actualizado_en = now()
       where id = old.unidad_id;
    end if;
    return old;
  end if;

  if new.estado_pago = 'cancelada' then
    v_estado := 'disponible';
  else
    v_estado := case
      when coalesce(new.saldo, 0) > 0.5 then 'por_pagar'
      else 'vendido'
    end;
  end if;

  -- Mantener sincronizado el estado de la propia venta.
  update public.equipo_ventas
     set estado_equipo = v_estado
   where id = new.id
     and estado_equipo is distinct from v_estado;

  if new.unidad_id is not null then
    update public.equipos_unidades
       set estado = v_estado,
           actualizado_en = now()
     where id = new.unidad_id;
  end if;

  return new;
end $$;

/* Una unidad con venta activa no puede tener un estado manual distinto:
   el estado siempre se deriva del saldo de su última venta activa. */
create or replace function public.trg_equipos_unidades_estado_venta()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_saldo numeric(12,2);
begin
  if new.estado is not distinct from old.estado then
    return new;
  end if;

  select v.saldo
    into v_saldo
    from public.equipo_ventas v
   where v.unidad_id = new.id
     and v.estado_pago <> 'cancelada'
   order by v.id desc
   limit 1;

  if found then
    new.estado := case
      when coalesce(v_saldo, 0) > 0.5 then 'por_pagar'
      else 'vendido'
    end;
  end if;

  return new;
end $$;

-- ------------------------------------------------------------
-- 4. Corregir los datos existentes (aplica a todos los equipos)
-- ------------------------------------------------------------
update public.equipo_ventas
   set estado_equipo = case
     when estado_pago = 'cancelada' then 'disponible'
     when coalesce(saldo, 0) > 0.5 then 'por_pagar'
     else 'vendido'
   end;

with ultima as (
  select distinct on (v.unidad_id)
         v.unidad_id,
         v.saldo
    from public.equipo_ventas v
   where v.unidad_id is not null
     and v.estado_pago <> 'cancelada'
   order by v.unidad_id, v.id desc
)
update public.equipos_unidades u
   set estado = case when coalesce(ultima.saldo, 0) > 0.5 then 'por_pagar' else 'vendido' end,
       actualizado_en = now()
  from ultima
 where u.id = ultima.unidad_id;

-- ------------------------------------------------------------
-- 5. Triggers
-- ------------------------------------------------------------
drop trigger if exists equipo_ventas_estado_unidad on public.equipo_ventas;
create trigger equipo_ventas_estado_unidad
  after insert or update of total, pagado, estado_pago, unidad_id
  on public.equipo_ventas
  for each row execute function public.trg_equipo_venta_estado_unidad();

drop trigger if exists equipo_ventas_estado_unidad_del on public.equipo_ventas;
create trigger equipo_ventas_estado_unidad_del
  after delete on public.equipo_ventas
  for each row execute function public.trg_equipo_venta_estado_unidad();

drop trigger if exists equipos_unidades_estado_venta on public.equipos_unidades;
create trigger equipos_unidades_estado_venta
  before update of estado on public.equipos_unidades
  for each row execute function public.trg_equipos_unidades_estado_venta();

-- ------------------------------------------------------------
-- 6. Exponer gastos_detalle en la vista de ventas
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

comment on function public.trg_equipo_venta_estado_unidad() is
  'Actualiza el estado de la unidad (vendido/por_pagar) según el saldo de la venta.';
comment on function public.trg_equipos_unidades_estado_venta() is
  'Impide estados manuales en unidades con venta activa.';

notify pgrst, 'reload schema';

commit;
