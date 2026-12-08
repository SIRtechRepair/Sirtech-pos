-- ============================================================
-- SIR·TECH POS · 31 · Órdenes canceladas antiguas en $0
-- Ejecutar después de 30_orden_supabase.sql.
--
-- Deja todas las órdenes canceladas con total $0.
-- Si tenían abonos, registra una devolución histórica por el
-- saldo neto y deja la orden pagada en $0.
-- Las órdenes "no reparables" no se tocan.
-- ============================================================

begin;

do $$
declare
  r record;
  v_items      numeric(12,2);
  v_pagado     numeric(12,2);
  v_devuelto   numeric(12,2);
  v_neto       numeric(12,2);
  v_metodo     text;
  v_fecha      timestamptz;
  v_nota       text;
begin
  for r in
    select o.id, o.numero, o.fecha_recibido, oc.fecha_cierre
      from public.ordenes o
      left join public.orden_cierres oc on oc.orden_id = o.id
     where o.estado = 'cancelado'
     order by o.id
  loop
    select coalesce(sum(precio_unitario * cantidad), 0)
      into v_items
      from public.orden_items
     where orden_id = r.id;

    select coalesce(sum(monto), 0)
      into v_pagado
      from public.pagos
     where orden_id = r.id;

    select coalesce(sum(monto), 0)
      into v_devuelto
      from public.orden_devoluciones
     where orden_id = r.id;

    v_neto := v_pagado - v_devuelto;

    if v_neto < -0.5 then
      raise notice 'Orden #%: devoluciones (%) mayores que pagos (%). Se omite.',
        r.numero, v_devuelto, v_pagado;
      continue;
    end if;

    if v_neto > 0.5 then
      select metodo into v_metodo
        from public.pagos
       where orden_id = r.id
       order by monto desc, fecha desc
       limit 1;
      if v_metodo is null then
        v_metodo := 'efectivo';
      end if;

      v_fecha := coalesce(r.fecha_cierre, r.fecha_recibido, now());

      insert into public.orden_devoluciones
        (orden_id, pago_id, fecha, monto, metodo, nota)
      values
        (r.id, null, v_fecha, v_neto, v_metodo,
         'Limpieza: orden cancelada, valor $0; abono devuelto.');

      v_devuelto := v_devuelto + v_neto;
    end if;

    update public.ordenes
       set descuento = v_items
     where id = r.id;

    v_nota := case
      when v_devuelto > 0.5
        then 'Limpieza: orden cancelada, valor $0; abono devuelto.'
      else 'Limpieza: orden cancelada, valor $0.'
    end;

    insert into public.orden_cierres
      (orden_id, estado, diagnostico, devuelto, total_final,
       fecha_cierre, nota)
    values
      (r.id, 'cancelado', 0, v_devuelto, 0,
       coalesce(r.fecha_cierre, r.fecha_recibido, now()), v_nota)
    on conflict (orden_id) do update
      set diagnostico = 0,
          devuelto = excluded.devuelto,
          total_final = 0,
          nota = excluded.nota;
  end loop;
end $$;

insert into public.migraciones (clave) values ('31_canceladas_cero')
on conflict (clave) do nothing;

-- Verificación: todo cancelado debe quedar en $0 y sin saldo.
select count(*) filter (where estado = 'cancelado') as canceladas,
       count(*) filter (where estado = 'cancelado' and total > 0.5) as con_total,
       count(*) filter (where estado = 'cancelado' and saldo > 0.5) as con_saldo,
       count(*) filter (where estado = 'cancelado' and pagado > 0.5) as con_pagado
  from public.ordenes;

commit;
