-- Listado detallado de accesorios vendidos, limpio para precios.
select
  v.numero as venta,
  v.fecha::date as fecha,
  upper(regexp_replace(btrim(coalesce(p.nombre, i.descripcion)), '\s+', ' ', 'g')) as producto,
  upper(translate(regexp_replace(btrim(coalesce(p.categoria, 'General')), '\s+', ' ', 'g'), 'ÁÉÍÓÚÜáéíóúü', 'AEIOUUaeiouu')) as categoria,
  i.cantidad,
  round(i.precio_unitario)::bigint as precio_unitario_cop,
  round(i.precio_unitario * i.cantidad)::bigint as precio_total_cop,
  'COP' as moneda,
  'venta_accesorio' as tipo_registro
from public.accesorio_venta_items i
join public.accesorio_ventas v on v.id = i.venta_id
left join public.productos p on p.id = i.producto_id
where v.estado <> 'cancelada'
  and i.precio_unitario > 0
order by v.fecha, v.numero, producto;
