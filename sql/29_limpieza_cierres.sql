-- ============================================================
-- SIR·TECH POS · 29 · Limpieza de órdenes viejas cerradas
-- Ejecutar después de 28_cierre_ordenes.sql.
--
-- Deja las órdenes canceladas/no reparables antiguas con saldo $0.
--
-- Modo 'diagnostico' (recomendado):
--   conserva lo abonado como diagnóstico cobrado y NO toca la caja.
--   Úsalo si esos abonos se quedaron en el negocio.
--
-- Modo 'devolver':
--   registra una devolución histórica por lo abonado y baja la caja.
--   Úsalo solo si ese dinero ya se devolvió y quieres reflejarlo.
--
-- Cambia v_modo antes de ejecutar si necesitas el otro comportamiento.
--
-- Nota: sql/31_canceladas_cero.sql deja después todas las órdenes
-- canceladas en $0 y registra la devolución de sus abonos.
-- ============================================================

begin;

do $$
declare
  v_modo         text := 'diagnostico'; -- 'diagnostico' o 'devolver'
  v_metodo       text;
  r              record;
  v_items        numeric(12,2);
  v_pagado       numeric(12,2);
  v_devuelto     numeric(12,2);
  v_neto         numeric(12,2);
  v_total_final  numeric(12,2);
  v_devolver     numeric(12,2);
begin
  if v_modo not in ('diagnostico', 'devolver') then
    raise exception 'Modo de limpieza inválido: %', v_modo;
  end if;

  for r in
    select o.id, o.numero, o.estado, o.fecha_recibido
      from public.ordenes o
      left join public.orden_cierres oc on oc.orden_id = o.id
     where o.estado in ('cancelado', 'no_reparable')
       and oc.orden_id is null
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
      raise notice 'Orden #%: devoluciones (%) mayores que abonos (%). Se omite para revisión manual.',
        r.numero, v_devuelto, v_pagado;
      continue;
    end if;

    if v_modo = 'devolver' then
      v_total_final := 0;
      v_devolver := greatest(v_neto, 0);

      select metodo into v_metodo
        from public.pagos
       where orden_id = r.id
       order by monto desc, fecha desc
       limit 1;
      if v_metodo is null then
        v_metodo := 'efectivo';
      end if;
    else
      v_total_final := greatest(v_neto, 0);
      v_devolver := 0;
    end if;

    update public.ordenes
       set descuento = v_items - v_total_final
     where id = r.id;

    if v_devolver > 0.5 then
      insert into public.orden_devoluciones
        (orden_id, pago_id, fecha, monto, metodo, nota)
      values
        (r.id, null, r.fecha_recibido, v_devolver, v_metodo,
         'Limpieza histórica: devolución de abonos de orden cerrada.');
    end if;

    insert into public.orden_cierres
      (orden_id, estado, diagnostico, devuelto, total_final,
       fecha_cierre, nota)
    values
      (r.id, r.estado, v_total_final, v_devuelto + v_devolver, v_total_final,
       r.fecha_recibido,
       case
         when v_modo = 'devolver'
           then 'Limpieza histórica: abonos devueltos; total final $0.'
         when v_total_final > 0.5
           then 'Limpieza histórica: se conservó lo abonado como diagnóstico; saldo $0.'
         else 'Limpieza histórica: orden cerrada sin cobro; total final $0.'
       end)
    on conflict (orden_id) do nothing;
  end loop;
end $$;

-- Verificación: no debe quedar ninguna cerrada con saldo.
select count(*) filter (where estado in ('cancelado', 'no_reparable')) as cerradas,
       count(*) filter (where estado in ('cancelado', 'no_reparable') and saldo > 0.5) as con_saldo,
       count(*) filter (where estado in ('cancelado', 'no_reparable') and total < -0.5) as con_total_negativo
  from public.ordenes;

commit;
