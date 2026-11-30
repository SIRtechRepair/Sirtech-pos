-- ============================================================
-- SIR·TECH POS · 25 · Abonos generales aplicados a cuotas
-- Ejecutar después de 24_contratos.sql.
--
-- Un abono general (cuota_id = null) se reparte entre las cuotas
-- más antiguas: paga completas las que alcance y deja parcial la
-- siguiente. El pago inicial no se reparte.
--
-- Esta migración reinstala la versión correcta del trigger, por si
-- el 11_equipos.sql se volvió a ejecutar después del 19 y dejó la
-- versión vieja que solo sumaba pagos directos.
-- ============================================================

begin;

create or replace function public.recalcular_cuotas_venta(p_venta_id bigint)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_general numeric(12,2);
  v_target  numeric(12,2);
  v_alloc   numeric(12,2);
  r         record;
begin
  -- 1. Pagos dirigidos directamente a cada cuota.
  for r in
    select id, monto from public.equipo_cuotas
     where venta_id = p_venta_id
     order by numero
  loop
    select coalesce(sum(monto), 0) into v_target
      from public.equipo_pagos
     where cuota_id = r.id;

    update public.equipo_cuotas
       set pagado = least(r.monto, v_target),
           estado = case
                      when least(r.monto, v_target) >= r.monto - 0.5 then 'pagada'
                      when least(r.monto, v_target) > 0 then 'parcial'
                      else 'pendiente'
                    end
     where id = r.id;
  end loop;

  -- 2. Abonos generales: se aplican a las cuotas más antiguas.
  select coalesce(sum(monto), 0) into v_general
    from public.equipo_pagos
   where venta_id = p_venta_id
     and cuota_id is null
     and tipo = 'abono';

  for r in
    select id, monto, pagado from public.equipo_cuotas
     where venta_id = p_venta_id
     order by numero
  loop
    exit when v_general <= 0.5;

    v_alloc := least(greatest(r.monto - r.pagado, 0), v_general);

    if v_alloc > 0 then
      update public.equipo_cuotas
         set pagado = r.pagado + v_alloc,
             estado = case
                        when r.pagado + v_alloc >= r.monto - 0.5 then 'pagada'
                        when r.pagado + v_alloc > 0 then 'parcial'
                        else 'pendiente'
                      end
       where id = r.id;

      v_general := v_general - v_alloc;
    end if;
  end loop;

  -- 3. El total pagado de la venta incluye inicial, cuotas y abonos.
  update public.equipo_ventas
     set pagado = coalesce((
           select sum(monto)
             from public.equipo_pagos
            where venta_id = p_venta_id
         ), 0)
   where id = p_venta_id;
end $$;

revoke all on function public.recalcular_cuotas_venta(bigint) from public, anon;

create or replace function public.trg_equipo_pago_recalc()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_venta bigint;
begin
  v_venta := coalesce(new.venta_id, old.venta_id);
  perform public.recalcular_cuotas_venta(v_venta);
  return null;
end $$;

drop trigger if exists equipo_pagos_recalc on public.equipo_pagos;
create trigger equipo_pagos_recalc
  after insert or update or delete on public.equipo_pagos
  for each row execute function public.trg_equipo_pago_recalc();

-- Recalcular las ventas existentes para corregir abonos viejos.
do $$
declare
  r record;
begin
  for r in select id from public.equipo_ventas loop
    perform public.recalcular_cuotas_venta(r.id);
  end loop;
end $$;

notify pgrst, 'reload schema';

commit;
