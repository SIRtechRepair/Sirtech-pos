-- ============================================================
-- SIR·TECH POS · 33 · Accesorios incluidos en ventas de equipos
-- Ejecutar después de 32_repuestos_donantes.sql.
--
-- - Permite agregar accesorios del inventario a una venta de equipo.
-- - Descuenta FIFO y registra una venta interna del negocio de
--   accesorios al negocio de equipos.
-- - En equipos de Sneider el valor interno es el costo FIFO.
-- - En equipos de Sociedad el valor interno lo define el usuario.
-- - Al eliminar la venta de equipo se devuelven los lotes al stock.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Venta interna de accesorios
-- ------------------------------------------------------------
alter table public.accesorio_ventas
  add column if not exists canal text not null default 'externo',
  add column if not exists equipo_venta_id bigint;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.accesorio_ventas'::regclass
       and conname = 'accesorio_ventas_canal_chk'
  ) then
    alter table public.accesorio_ventas
      add constraint accesorio_ventas_canal_chk
      check (canal in ('externo','equipo'));
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.accesorio_ventas'::regclass
       and conname = 'accesorio_ventas_equipo_venta_fk'
  ) then
    alter table public.accesorio_ventas
      add constraint accesorio_ventas_equipo_venta_fk
      foreign key (equipo_venta_id)
      references public.equipo_ventas(id) on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.accesorio_ventas'::regclass
       and conname = 'accesorio_ventas_canal_equipo_chk'
  ) then
    alter table public.accesorio_ventas
      add constraint accesorio_ventas_canal_equipo_chk
      check (
        (canal = 'equipo' and equipo_venta_id is not null)
        or (canal = 'externo' and equipo_venta_id is null)
      );
  end if;
end $$;

create unique index if not exists accesorio_ventas_equipo_venta_uidx
  on public.accesorio_ventas (equipo_venta_id)
  where equipo_venta_id is not null;
create index if not exists accesorio_ventas_canal_idx
  on public.accesorio_ventas (canal);

-- ------------------------------------------------------------
-- 2. Vista de ventas de accesorios
-- ------------------------------------------------------------
drop view if exists public.v_accesorio_ventas;
create view public.v_accesorio_ventas
with (security_invoker = true) as
select v.*,
       case when v.saldo > 0.5 then 'por_pagar' else 'pagada' end as estado_pago
  from public.accesorio_ventas v;

revoke all on public.v_accesorio_ventas from anon, authenticated;
grant select on public.v_accesorio_ventas to authenticated;

-- ------------------------------------------------------------
-- 3. Cálculos de la venta interna
-- ------------------------------------------------------------
create or replace function public.trg_accesorio_venta_calc()
returns trigger
language plpgsql
as $$
declare
  v_total  numeric(12,2);
  v_costo  numeric(12,2);
  v_pagado numeric(12,2);
begin
  select coalesce(sum(precio_unitario * cantidad), 0),
         coalesce(sum(costo_total), 0)
    into v_total, v_costo
    from public.accesorio_venta_items
   where venta_id = new.id;

  select coalesce(sum(monto), 0)
    into v_pagado
    from public.accesorio_pagos
   where venta_id = new.id;

  new.total := v_total - coalesce(new.descuento, 0);
  new.costo_total := v_costo;

  if coalesce(new.canal, 'externo') = 'equipo' then
    new.pagado := new.total;
    new.saldo := 0;
    if new.estado <> 'cancelada' then
      new.estado := 'pagada';
    end if;
  else
    new.pagado := v_pagado;
    new.saldo := new.total - v_pagado;
    if new.estado <> 'cancelada' then
      new.estado := case when new.saldo > 0.5 then 'por_pagar' else 'pagada' end;
    end if;
  end if;

  new.actualizado_en := now();
  return new;
end $$;

drop trigger if exists acc_venta_calc on public.accesorio_ventas;
create trigger acc_venta_calc
  before insert or update on public.accesorio_ventas
  for each row execute function public.trg_accesorio_venta_calc();

create or replace function public.trg_accesorio_recalc()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_id      bigint;
  v_total   numeric(12,2);
  v_costo   numeric(12,2);
  v_pagado  numeric(12,2);
  v_neto    numeric(12,2);
  v_canal   text;
  v_desc    numeric(12,2);
begin
  v_id := coalesce(new.venta_id, old.venta_id);

  select coalesce(sum(precio_unitario * cantidad), 0),
         coalesce(sum(costo_total), 0)
    into v_total, v_costo
    from public.accesorio_venta_items
   where venta_id = v_id;

  select coalesce(canal, 'externo'), coalesce(descuento, 0)
    into v_canal, v_desc
    from public.accesorio_ventas
   where id = v_id;

  if not found then
    return null;
  end if;

  v_neto := v_total - v_desc;

  if v_canal = 'equipo' then
    v_pagado := v_neto;
  else
    select coalesce(sum(monto), 0)
      into v_pagado
      from public.accesorio_pagos
     where venta_id = v_id;
  end if;

  update public.accesorio_ventas
     set total = v_neto,
         costo_total = v_costo,
         pagado = v_pagado,
         saldo = v_neto - v_pagado,
         estado = case
                    when v_canal = 'equipo' then 'pagada'
                    when v_neto - v_pagado > 0.5 then 'por_pagar'
                    else 'pagada'
                  end,
         actualizado_en = now()
   where id = v_id
     and estado <> 'cancelada';

  return null;
end $$;

drop trigger if exists acc_items_recalc on public.accesorio_venta_items;
create trigger acc_items_recalc
  after insert or update or delete on public.accesorio_venta_items
  for each row execute function public.trg_accesorio_recalc();

drop trigger if exists acc_pagos_recalc on public.accesorio_pagos;
create trigger acc_pagos_recalc
  after insert or update or delete on public.accesorio_pagos
  for each row execute function public.trg_accesorio_recalc();

-- ------------------------------------------------------------
-- 4. Crear venta de equipo con accesorios incluidos
-- ------------------------------------------------------------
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
  v_venta      bigint;
  v_numero     integer;
  v_total      numeric(12,2) := coalesce((p_venta->>'total')::numeric, 0);
  v_inicial    numeric(12,2) := coalesce((p_venta->>'inicial')::numeric, 0);
  v_n          integer := coalesce((p_venta->>'numero_cuotas')::integer, 0);
  v_valor      numeric(12,2) := coalesce((p_venta->>'valor_cuota')::numeric, 0);
  v_fecha      timestamptz := coalesce(nullif(p_venta->>'fecha', '')::timestamptz, now());
  v_primer     date;
  v_fecha_c    date;
  v_suma       numeric(12,2);
  v_monto      numeric(12,2);
  v_origen     text;
  v_dequien    text;
  v_comision   numeric(12,2);
  v_pago       jsonb;
  v_ag         jsonb;
  v_prod       bigint;
  v_cant       numeric(12,2);
  v_fifo       jsonb;
  v_costo      numeric(12,2);
  v_desc       text;
  v_precio     numeric(12,2);
  v_transfer   numeric(12,2);
  v_venta_acc  bigint;
  v_item_acc   bigint;
  v_lote       jsonb;
  i            integer;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if v_total < 0 then
    raise exception 'El total no puede ser negativo';
  end if;
  if v_total = 0 and v_n > 0 then
    raise exception 'Una venta con valor 0 no puede tener cuotas';
  end if;
  if v_inicial < 0 or v_inicial > v_total + 0.5 then
    raise exception 'El inicial no puede superar el total';
  end if;
  if v_n > 0 and v_valor <= 0 then
    raise exception 'Escribe el valor de la cuota';
  end if;

  v_origen  := coalesce(nullif(trim(coalesce(p_venta->>'origen', '')), ''), 'SNEIDER');
  v_dequien := nullif(upper(trim(coalesce(p_venta->>'de_quien_es', ''))), '');
  v_comision := case
                  when v_origen = 'SOCIEDAD' and v_dequien = 'GAMBOA'
                    then round(v_total * 0.04)
                  else 0
                end;

  v_primer := coalesce(
    nullif(p_venta->>'primer_pago', '')::date,
    (v_fecha at time zone 'America/Bogota')::date + interval '1 month'
  );

  insert into public.equipo_ventas
    (fecha, unidad_id, equipo, cpu, ram, almacenamiento, detalles, vendedor,
     comprador, cliente_id, contacto, total, precio_contado, costo, comision,
     envio, gastos, inicial, numero_cuotas, valor_cuota, primer_pago,
     dia_limite, estado_equipo, origen, de_quien_es, notas, creado_por)
  values
    (v_fecha,
     nullif(p_venta->>'unidad_id', '')::bigint,
     trim(coalesce(p_venta->>'equipo', 'Equipo')),
     nullif(trim(coalesce(p_venta->>'cpu', '')), ''),
     nullif(trim(coalesce(p_venta->>'ram', '')), ''),
     nullif(trim(coalesce(p_venta->>'almacenamiento', '')), ''),
     nullif(trim(coalesce(p_venta->>'detalles', '')), ''),
     nullif(trim(coalesce(p_venta->>'vendedor', '')), ''),
     nullif(trim(coalesce(p_venta->>'comprador', '')), ''),
     nullif(p_venta->>'cliente_id', '')::bigint,
     nullif(trim(coalesce(p_venta->>'contacto', '')), ''),
     v_total,
     coalesce((p_venta->>'precio_contado')::numeric, v_total),
     coalesce((p_venta->>'costo')::numeric, 0),
     v_comision,
     coalesce((p_venta->>'envio')::numeric, 0),
     coalesce((p_venta->>'gastos')::numeric, 0),
     v_inicial, v_n, v_valor,
     case when v_n > 0 then v_primer else null end,
     coalesce((p_venta->>'dia_limite')::integer, 5),
     coalesce(nullif(p_venta->>'estado_equipo', ''), 'vendido'),
     v_origen,
     v_dequien,
     nullif(trim(coalesce(p_venta->>'notas', '')), ''),
     auth.uid())
  returning id, numero into v_venta, v_numero;

  if nullif(p_venta->>'unidad_id', '') is not null then
    update public.equipos_unidades
       set estado = 'vendido', actualizado_en = now()
     where id = (p_venta->>'unidad_id')::bigint;
  end if;

  if v_n > 0 then
    v_suma := v_inicial;
    for i in 1..v_n loop
      v_monto := case when i = v_n then greatest(v_total - v_suma, 0) else v_valor end;
      if v_monto > 0 then
        v_fecha_c := (v_primer + ((i - 1) || ' months')::interval)::date;
        insert into public.equipo_cuotas
          (venta_id, numero, fecha_vencimiento, monto)
        values
          (v_venta, i, v_fecha_c, v_monto);
        v_suma := v_suma + v_monto;
      end if;
    end loop;
  end if;

  if p_pagos is not null then
    for v_pago in select * from jsonb_array_elements(p_pagos)
    loop
      if coalesce((v_pago->>'monto')::numeric, 0) > 0 then
        insert into public.equipo_pagos
          (venta_id, cuota_id, fecha, monto, metodo, tipo, nota, usuario)
        values
          (v_venta,
           nullif(v_pago->>'cuota_id', '')::bigint,
           coalesce(nullif(v_pago->>'fecha', '')::timestamptz, v_fecha),
           (v_pago->>'monto')::numeric,
           coalesce(nullif(v_pago->>'metodo', ''), 'efectivo'),
           coalesce(nullif(v_pago->>'tipo', ''), 'abono'),
           nullif(trim(coalesce(v_pago->>'nota', '')), ''),
           auth.uid());
      end if;
    end loop;
  end if;

  if p_agregados is not null and jsonb_array_length(p_agregados) > 0 then
    for v_ag in select * from jsonb_array_elements(p_agregados)
    loop
      v_prod := nullif(v_ag->>'producto_id', '')::bigint;
      v_cant := coalesce((v_ag->>'cantidad')::numeric, 1);
      v_precio := coalesce((v_ag->>'precio_unitario')::numeric, 0);
      v_desc := nullif(trim(coalesce(v_ag->>'descripcion', '')), '');
      v_costo := 0;
      v_transfer := 0;

      if v_cant <= 0 then
        raise exception 'La cantidad de accesorios debe ser mayor a 0';
      end if;
      if v_precio < 0 then
        raise exception 'El valor de los accesorios no puede ser negativo';
      end if;

      if v_prod is not null then
        select nombre into v_desc
          from public.productos
         where id = v_prod;
        if v_desc is null then
          raise exception 'Producto % no encontrado', v_prod;
        end if;

        v_fifo := public.consumir_fifo(v_prod, v_cant);
        v_costo := coalesce((v_fifo->>'costo_total')::numeric, 0);

        -- El negocio de equipos le compra al de accesorios:
        -- Sneider paga el costo FIFO; Sociedad paga el valor definido.
        if v_origen = 'SNEIDER' then
          v_transfer := v_costo / v_cant;
        else
          v_transfer := v_precio;
        end if;

        if v_venta_acc is null then
          insert into public.accesorio_ventas
            (fecha, cliente_nombre, canal, equipo_venta_id, notas, creado_por)
          values
            (v_fecha,
             'Equipo #' || v_numero ||
               coalesce(' · ' || nullif(trim(coalesce(p_venta->>'comprador', '')), ''), ''),
             'equipo',
             v_venta,
             'Accesorios incluidos en la venta de equipo #' || v_numero,
             auth.uid())
          returning id into v_venta_acc;
        end if;

        insert into public.accesorio_venta_items
          (venta_id, producto_id, descripcion, cantidad, precio_unitario,
           costo_unitario, costo_total)
        values
          (v_venta_acc, v_prod, v_desc, v_cant, v_transfer,
           case when v_cant > 0 then v_costo / v_cant else 0 end,
           v_costo)
        returning id into v_item_acc;

        for v_lote in select * from jsonb_array_elements(v_fifo->'lotes')
        loop
          insert into public.accesorio_venta_lotes
            (venta_item_id, lote_id, cantidad, costo_unitario)
          values
            (v_item_acc,
             (v_lote->>'lote_id')::bigint,
             (v_lote->>'cantidad')::numeric,
             (v_lote->>'costo_unitario')::numeric);
        end loop;

        insert into public.accesorio_movimientos
          (producto_id, tipo, cantidad, costo_unitario, referencia_id, nota, usuario)
        values
          (v_prod, 'venta', -v_cant,
           case when v_cant > 0 then v_costo / v_cant else 0 end,
           v_venta,
           'Accesorio en venta de equipo #' || v_numero,
           auth.uid());
      else
        -- Agregado libre sin producto de inventario: solo valor.
        v_transfer := v_precio;
      end if;

      if v_desc is not null then
        insert into public.equipo_venta_agregados
          (venta_id, producto_id, descripcion, cantidad, precio_unitario,
           costo_unitario, costo_total)
        values
          (v_venta, v_prod, v_desc, v_cant, v_transfer,
           case when v_cant > 0 then v_costo / v_cant else 0 end,
           v_costo);
      end if;
    end loop;

    update public.equipo_ventas
       set costo_agregados = coalesce((
             select sum(precio_unitario * cantidad)
               from public.equipo_venta_agregados
              where venta_id = v_venta
           ), 0)
     where id = v_venta;
  end if;

  return v_venta;
end $$;

revoke all on function public.crear_venta_equipo(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.crear_venta_equipo(jsonb, jsonb, jsonb) to authenticated;

-- ------------------------------------------------------------
-- 5. Restaurar stock y eliminar ventas
-- ------------------------------------------------------------
create or replace function public.restaurar_stock_venta_accesorio(p_venta_id bigint)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  r record;
  p bigint;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  for r in
    select avl.lote_id, avl.cantidad, pl.producto_id, pl.costo_unitario
      from public.accesorio_venta_lotes avl
      join public.accesorio_venta_items avi on avi.id = avl.venta_item_id
      join public.producto_lotes pl on pl.id = avl.lote_id
     where avi.venta_id = p_venta_id
  loop
    update public.producto_lotes
       set cantidad_restante = least(cantidad_inicial, cantidad_restante + r.cantidad)
     where id = r.lote_id;

    insert into public.accesorio_movimientos
      (producto_id, tipo, cantidad, costo_unitario, referencia_id, nota, usuario)
    values
      (r.producto_id, 'ajuste', r.cantidad, r.costo_unitario, p_venta_id,
       'Venta eliminada: stock restaurado', auth.uid());
  end loop;

  for p in
    select distinct pl.producto_id
      from public.accesorio_venta_lotes avl
      join public.accesorio_venta_items avi on avi.id = avl.venta_item_id
      join public.producto_lotes pl on pl.id = avl.lote_id
     where avi.venta_id = p_venta_id
  loop
    update public.productos pr
       set stock = (select coalesce(sum(cantidad_restante), 0)
                      from public.producto_lotes
                     where producto_id = pr.id)
     where pr.id = p;
  end loop;
end $$;

revoke all on function public.restaurar_stock_venta_accesorio(bigint)
  from public, anon, authenticated;

create or replace function public.eliminar_venta_accesorio(p_venta_id bigint)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  if exists (
    select 1
      from public.accesorio_ventas
     where id = p_venta_id
       and (canal = 'equipo' or equipo_venta_id is not null)
  ) then
    raise exception 'Esta venta es interna de una venta de equipo. Elimínala desde la venta de equipo.';
  end if;

  perform public.restaurar_stock_venta_accesorio(p_venta_id);
  delete from public.accesorio_ventas where id = p_venta_id;
end $$;

revoke all on function public.eliminar_venta_accesorio(bigint) from public, anon;
grant execute on function public.eliminar_venta_accesorio(bigint) to authenticated;

create or replace function public.eliminar_venta_equipo(p_venta_id bigint)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_unidad bigint;
  v_acc    bigint;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  select unidad_id into v_unidad
    from public.equipo_ventas
   where id = p_venta_id
   for update;

  if not found then
    raise exception 'Venta de equipo no encontrada';
  end if;

  select id into v_acc
    from public.accesorio_ventas
   where equipo_venta_id = p_venta_id
   for update;

  if v_acc is not null then
    perform public.restaurar_stock_venta_accesorio(v_acc);
    delete from public.accesorio_ventas where id = v_acc;
  end if;

  delete from public.equipo_ventas where id = p_venta_id;

  if v_unidad is not null then
    update public.equipos_unidades
       set estado = 'disponible', actualizado_en = now()
     where id = v_unidad;
  end if;
end $$;

revoke all on function public.eliminar_venta_equipo(bigint) from public, anon;
grant execute on function public.eliminar_venta_equipo(bigint) to authenticated;

-- ------------------------------------------------------------
-- 6. Documentación
-- ------------------------------------------------------------
comment on column public.accesorio_ventas.canal is
  'externo = venta al cliente; equipo = venta interna a una venta de equipo.';
comment on column public.accesorio_ventas.equipo_venta_id is
  'Venta de equipo que incluye estos accesorios.';
comment on function public.crear_venta_equipo(jsonb, jsonb, jsonb) is
  'Registra una venta de equipo y, si vienen agregados, descuenta accesorios FIFO y crea la venta interna al negocio de equipos.';
comment on function public.eliminar_venta_equipo(bigint) is
  'Elimina una venta de equipo, restaura los accesorios al stock y libera la unidad.';
comment on function public.restaurar_stock_venta_accesorio(bigint) is
  'Devuelve al stock los lotes consumidos por una venta de accesorios. Uso interno.';

notify pgrst, 'reload schema';

commit;
