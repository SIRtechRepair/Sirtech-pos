-- Precio de referencia por accesorio vendido.
with base as (
  select
    v.numero as venta,
    v.fecha::date as fecha,
    upper(regexp_replace(btrim(coalesce(p.nombre, i.descripcion)), '\s+', ' ', 'g')) as producto,
    upper(translate(regexp_replace(btrim(coalesce(p.categoria, 'General')), '\s+', ' ', 'g'), 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu')) as categoria,
    i.cantidad,
    i.precio_unitario
  from public.accesorio_venta_items i
  join public.accesorio_ventas v on v.id = i.venta_id
  left join public.productos p on p.id = i.producto_id
  where v.estado <> 'cancelada'
    and i.precio_unitario > 0
)
select
  producto,
  categoria,
  count(*)::int as veces,
  sum(cantidad)::numeric(12,2) as cantidad_total,
  min(round(precio_unitario)::bigint) as precio_min_cop,
  max(round(precio_unitario)::bigint) as precio_max_cop,
  round(avg(precio_unitario))::bigint as precio_promedio_cop,
  (array_agg(round(precio_unitario)::bigint order by fecha desc, venta desc))[1] as precio_ultimo_cop,
  max(fecha) as fecha_ultimo,
  'COP' as moneda,
  'precio_accesorio' as tipo_registro
from base
group by producto, categoria
order by categoria, producto;
