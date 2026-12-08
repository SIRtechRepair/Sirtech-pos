-- ============================================================
-- SIR·TECH POS · 30 · Orden y optimización de Supabase
-- Ejecutar después de 29_limpieza_cierres.sql.
--
-- - Reemplaza índices inútiles por índices trigram.
-- - Agrega índices de llaves foráneas y cartera.
-- - Normaliza permisos de tablas, vistas, secuencias y funciones.
-- - Documenta tablas, columnas y vistas.
-- - Registra las migraciones aplicadas.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Búsquedas por texto
-- ------------------------------------------------------------
create extension if not exists pg_trgm;

-- ------------------------------------------------------------
-- 2. Índices redundantes o inútiles
-- ------------------------------------------------------------
drop index if exists public.equipo_contratos_venta_idx;
drop index if exists public.clientes_nombre_idx;
drop index if exists public.clientes_tel_idx;
drop index if exists public.ordenes_imei_idx;
drop index if exists public.productos_nombre_idx;
drop index if exists public.idx_servicios_activo;

-- ------------------------------------------------------------
-- 3. Índices para ILIKE '%texto%'
-- ------------------------------------------------------------
create index if not exists clientes_nombre_trgm_idx
  on public.clientes using gin (nombre gin_trgm_ops);
create index if not exists clientes_telefono_trgm_idx
  on public.clientes using gin (telefono_norm gin_trgm_ops);
create index if not exists ordenes_equipo_trgm_idx
  on public.ordenes using gin (equipo gin_trgm_ops);
create index if not exists ordenes_imei_trgm_idx
  on public.ordenes using gin (imei gin_trgm_ops);
create index if not exists ordenes_falla_trgm_idx
  on public.ordenes using gin (falla gin_trgm_ops);

-- ------------------------------------------------------------
-- 4. Llaves foráneas usadas por los detalles
-- ------------------------------------------------------------
create index if not exists accesorio_venta_items_venta_idx
  on public.accesorio_venta_items (venta_id);
create index if not exists accesorio_pagos_venta_idx
  on public.accesorio_pagos (venta_id);
create index if not exists equipo_pagos_venta_idx
  on public.equipo_pagos (venta_id);
create index if not exists equipo_venta_agregados_venta_idx
  on public.equipo_venta_agregados (venta_id);
create index if not exists accesorio_venta_lotes_item_idx
  on public.accesorio_venta_lotes (venta_item_id);

-- ------------------------------------------------------------
-- 5. Listados por fecha y cliente
-- ------------------------------------------------------------
create index if not exists accesorio_ventas_fecha_idx
  on public.accesorio_ventas (fecha desc);
create index if not exists accesorio_ventas_cliente_idx
  on public.accesorio_ventas (cliente_id);
create index if not exists equipo_ventas_fecha_idx
  on public.equipo_ventas (fecha desc);
create index if not exists equipo_ventas_cliente_idx
  on public.equipo_ventas (cliente_id);

-- ------------------------------------------------------------
-- 6. Cartera: solo órdenes con saldo real
-- ------------------------------------------------------------
create index if not exists ordenes_cartera_idx
  on public.ordenes (fecha_recibido)
  where saldo > 0.5 and estado not in ('cancelado', 'no_reparable');

-- ------------------------------------------------------------
-- 7. Vista sin uso
-- ------------------------------------------------------------
drop view if exists public.v_ordenes_resumen;

-- ------------------------------------------------------------
-- 8. Permisos de tablas y vistas
-- ------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke truncate, trigger, references, maintain on all tables in schema public from authenticated;
revoke insert, update, delete, truncate, trigger, references, maintain
  on public.v_accesorio_stock,
     public.v_accesorio_ventas,
     public.v_cartera,
     public.v_equipo_ventas
  from authenticated;

-- ------------------------------------------------------------
-- 9. Secuencias
-- ------------------------------------------------------------
revoke all on all sequences in schema public from anon;
revoke update on all sequences in schema public from authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ------------------------------------------------------------
-- 10. Funciones
-- ------------------------------------------------------------
revoke all on all functions in schema public from public, anon;

grant execute on function public.es_staff() to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.norm_producto(text) to authenticated;
grant execute on function public.resumen_clientes() to authenticated;
grant execute on function public.cerrar_orden_sin_reparacion(bigint, text, numeric, boolean, text, timestamptz, text) to authenticated;
grant execute on function public.actualizar_lote(bigint, numeric, numeric, numeric, date, text, text) to authenticated;
grant execute on function public.ajustar_stock(bigint, numeric, numeric) to authenticated;
grant execute on function public.aplicar_dia_limite(bigint, integer) to authenticated;
grant execute on function public.costo_fifo(bigint, numeric) to authenticated;
grant execute on function public.crear_venta_equipo(jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.eliminar_venta_accesorio(bigint) to authenticated;
grant execute on function public.guardar_contrato_equipo(bigint, jsonb) to authenticated;
grant execute on function public.guardar_equipo_unidad(jsonb, jsonb) to authenticated;
grant execute on function public.ingresar_lote(jsonb, jsonb) to authenticated;
grant execute on function public.registrar_garantia_accesorio(jsonb) to authenticated;
grant execute on function public.registrar_pago_equipo(bigint, bigint, numeric, text, timestamptz, text) to authenticated;
grant execute on function public.recalcular_cuotas_venta(bigint) to authenticated;
grant execute on function public.vender_accesorios(jsonb, jsonb, jsonb) to authenticated;

-- Las funciones de trigger y el alta de perfiles no se llaman por RPC.
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as firma
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and (p.proname like 'trg_%' or p.proname = 'nuevo_perfil')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
  end loop;
end $$;

-- ------------------------------------------------------------
-- 11. Privilegios por defecto para objetos futuros de postgres
-- ------------------------------------------------------------
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema public
  grant execute on functions to authenticated;

-- ------------------------------------------------------------
-- 12. Documentación
-- ------------------------------------------------------------
comment on table public.clientes is 'Clientes del taller y datos de contacto.';
comment on table public.ordenes is 'Órdenes de reparación; totales y saldo calculados por triggers.';
comment on table public.orden_items is 'Servicios y repuestos de cada orden.';
comment on table public.pagos is 'Abonos recibidos por orden.';
comment on table public.garantias is 'Garantías y daños asociados a órdenes.';
comment on table public.historial_estados is 'Bitácora de cambios de estado de las órdenes.';
comment on table public.movimientos_dinero is 'Gastos, retiros, préstamos y traslados de caja.';
comment on table public.servicios is 'Catálogo de servicios del taller, sin precios.';
comment on table public.productos is 'Catálogo de accesorios y repuestos.';
comment on table public.producto_lotes is 'Lotes FIFO de productos.';
comment on table public.accesorio_ventas is 'Ventas de accesorios.';
comment on table public.accesorio_venta_items is 'Detalle de productos vendidos en accesorios.';
comment on table public.accesorio_pagos is 'Abonos de ventas de accesorios.';
comment on table public.accesorio_venta_lotes is 'Lotes consumidos por cada venta de accesorio.';
comment on table public.accesorio_movimientos is 'Entradas, salidas y ajustes de inventario de accesorios.';
comment on table public.accesorio_garantias is 'Garantías de accesorios.';
comment on table public.equipos_unidades is 'Inventario de equipos por IMEI o serial.';
comment on table public.equipo_unidad_gastos is 'Gastos asociados a una unidad de equipo.';
comment on table public.equipo_ventas is 'Ventas de equipos de contado o a cuotas.';
comment on table public.equipo_cuotas is 'Cuotas de ventas de equipos.';
comment on table public.equipo_pagos is 'Pagos de cuotas o abonos de equipos.';
comment on table public.equipo_venta_agregados is 'Productos o servicios agregados a una venta de equipo.';
comment on table public.equipo_contratos is 'Copias de contratos de venta de equipos.';
comment on table public.orden_cierres is 'Cierre de órdenes canceladas o no reparables.';
comment on table public.orden_devoluciones is 'Devoluciones de abonos de órdenes.';
comment on table public.perfiles is 'Perfiles y roles de usuarios del POS.';
comment on table public.migraciones is 'Bitácora de migraciones e importaciones aplicadas.';

comment on column public.ordenes.estado is 'Estado actual de la orden.';
comment on column public.ordenes.descuento is 'Descuento aplicado sobre los ítems.';
comment on column public.ordenes.total is 'Valor final cobrado al cliente.';
comment on column public.ordenes.pagado is 'Abonos netos recibidos: pagos menos devoluciones.';
comment on column public.ordenes.saldo is 'Saldo pendiente: total menos pagado.';
comment on column public.ordenes.ganancia is 'Total menos costos, gastos y envíos.';
comment on column public.pagos.monto is 'Valor del abono.';
comment on column public.orden_devoluciones.monto is 'Valor devuelto al cliente.';
comment on column public.orden_cierres.diagnostico is 'Diagnóstico cobrado al cerrar la orden.';
comment on column public.orden_cierres.devuelto is 'Total de abonos devueltos.';
comment on column public.orden_cierres.total_final is 'Total final de la orden cerrada.';
comment on column public.accesorio_ventas.estado is 'Estado de la venta de accesorios.';
comment on column public.equipo_ventas.estado_pago is 'Estado de pago de la venta de equipo.';
comment on column public.equipo_cuotas.estado is 'Estado de la cuota.';
comment on column public.producto_lotes.cantidad_restante is 'Cantidad disponible del lote para FIFO.';
comment on column public.equipos_unidades.estado is 'Estado del equipo en inventario.';

comment on view public.v_cartera is 'Órdenes con saldo pendiente, sin canceladas ni no reparables.';
comment on view public.v_accesorio_stock is 'Stock y costo promedio por producto.';
comment on view public.v_accesorio_ventas is 'Ventas de accesorios con estado de pago.';
comment on view public.v_equipo_ventas is 'Ventas de equipos con cuotas, mora y estado de pago.';

comment on function public.resumen_clientes() is 'Totales y saldos por cliente, sin deuda de órdenes cerradas.';
comment on function public.cerrar_orden_sin_reparacion(bigint, text, numeric, boolean, text, timestamptz, text)
  is 'Cierra una orden cancelada o no reparable con diagnóstico opcional y devolución de abonos.';

-- ------------------------------------------------------------
-- 13. Bitácora de migraciones
-- ------------------------------------------------------------
insert into public.migraciones (clave) values
  ('28_cierre_ordenes'),
  ('29_limpieza_cierres'),
  ('30_orden_supabase')
on conflict (clave) do nothing;

-- ------------------------------------------------------------
-- 14. Estadísticas
-- ------------------------------------------------------------
analyze;

commit;
