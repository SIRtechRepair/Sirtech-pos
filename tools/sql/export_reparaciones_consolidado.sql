-- Precio de referencia por equipo + reparación, a partir de órdenes entregadas.
with base as (
  select
    o.numero,
    o.fecha_recibido::date as fecha,
    upper(regexp_replace(btrim(o.equipo), '\s+', ' ', 'g')) as equipo_original,
    upper(regexp_replace(btrim(i.descripcion), '\s+', ' ', 'g')) as reparacion_original,
    i.cantidad,
    i.precio_unitario
  from public.orden_items i
  join public.ordenes o on o.id = i.orden_id
  where i.tipo = 'servicio'
    and o.estado = 'entregado'
    and i.precio_unitario > 0
    and upper(btrim(o.equipo)) not in ('CONTRATO', 'PRESTAMO', 'CARGADOR')
),
norm as (
  select
    numero,
    fecha,
    equipo_original,
    case
      when equipo_original like 'TRABAJO REMOTO%' then 'SERVICIO REMOTO'
      when equipo_original in ('CELULAR', 'CELULARES', '2 CELULARES') then 'CELULAR GENERICO'
      when equipo_original in ('PC', 'PC DE MESA', 'PC MESA') then 'PC ESCRITORIO'
      when equipo_original = 'PORTATIL' then 'PORTATIL GENERICO'
      when equipo_original in (
        'SAMSUNG', 'MOTOROLA', 'OPPO', 'VIVO', 'REDMI', 'HUAWEI', 'INFINIX',
        'LENOVO', 'ALIENWARE', 'HYUNDAI', 'ACER', 'HP', 'ASUS', 'DELL',
        'COMPAQ', 'TECNO', 'APPLE', 'XIAOMI', 'HONOR'
      ) then equipo_original || ' GENERICO'
      when equipo_original ~ '^A[0-9]' then 'SAMSUNG ' || equipo_original
      when equipo_original ~ '^S[0-9]' then 'SAMSUNG ' || equipo_original
      when equipo_original ~ '^Y[0-9]' then 'HUAWEI ' || equipo_original
      when equipo_original ~ '^P[0-9]' then 'HUAWEI ' || equipo_original
      when equipo_original like 'REDMI%' or equipo_original like 'POCO%' then 'XIAOMI ' || equipo_original
      when equipo_original like 'MOTO %' then 'MOTOROLA ' || equipo_original
      when equipo_original ~ '^[0-9]+ PLUS$' then 'IPHONE ' || equipo_original
      when equipo_original in ('14PM TO 16PM', '15PM 16PM') then 'IPHONE PRO MAX'
      when equipo_original ~ '^(X|XS|XR|11|12|13|14|15|16)( |$)' then 'IPHONE ' || equipo_original
      else equipo_original
    end as equipo,
    reparacion_original,
    case
      when reparacion_original = 'REANIMAR BATERIA' then 'REANIMACIÓN DE BATERÍA'
      when reparacion_original = 'REPARACION/INSTALACION DE CAMARAS' then 'REPARACIÓN / INSTALACIÓN DE CÁMARAS'
      when reparacion_original = 'REPARACION/REEMPLAZO DE HUELLA' then 'REPARACIÓN / REEMPLAZO DE HUELLA'
      else reparacion_original
    end as reparacion,
    cantidad,
    precio_unitario
  from base
  where reparacion_original not in (
    'EMPEÑO', 'INVENTARIAR', 'PARTIDO', 'JOHANNA ESCOBAR', 'KREDIYA', 'PAYJOY',
    'PRESTAMO A GITHZON', 'PRESTAMO A LATORRE', 'PRESTAMO GHITZON', 'PRESTAMO PACHECO',
    'SERVICIO', 'TRABAJO', 'A22', 'F4', 'IPHOP', 'COMPLETADOPAQUETE INTERRAPIDISIMO',
    'DRIVE', 'VENTA DE ACCESORIOS', 'REALIZAR HOJA DE VIDA'
  )
),
clean as (
  select
    equipo,
    case
      when equipo like '%REMOTO%' then 'SERVICIO REMOTO'
      when equipo like 'AIO%' or equipo like '%ALL IN ONE%' then 'COMPUTADOR'
      when equipo like '%PC%'
        or equipo like '%PORTATIL%'
        or equipo like '%LAPTOP%'
        or equipo like '%NOTEBOOK%'
        or equipo like '%COMPUTADOR%'
        or equipo like 'ACER%'
        or equipo like 'HP %'
        or equipo like 'ASUS%'
        or equipo like 'DELL%'
        or equipo like 'LENOVO%'
        or equipo like 'COMPAQ%'
        or equipo like 'ALIENWARE%'
        or equipo like '%IDEAPAD%'
        or equipo like '%NITRO%'
        or equipo like '%TUF%'
        then 'COMPUTADOR'
      when equipo like 'AIRPODS%' or equipo like 'AIPODS%' or equipo like 'ASTRO%' or equipo like 'AUDIFONOS%' then 'AUDIFONOS'
      when equipo like 'APPLE WATCH%' or equipo like 'WATCH%' then 'RELOJ'
      when equipo like 'IPAD%' or equipo like 'TABLET%' then 'TABLET'
      when equipo like 'PLAYSTATION%' or equipo like 'XBOX%' or equipo like 'NINTENDO%' then 'CONSOLA'
      when equipo like 'IMPRESORA%' then 'IMPRESORA'
      when equipo like 'TV%' or equipo like 'TELEVISOR%' then 'TV'
      else 'CELULAR'
    end as categoria_equipo,
    reparacion,
    fecha,
    numero,
    precio_unitario
  from norm
)
select
  equipo,
  categoria_equipo,
  reparacion,
  count(*)::int as veces,
  min(round(precio_unitario)::bigint) as precio_min_cop,
  max(round(precio_unitario)::bigint) as precio_max_cop,
  round(avg(precio_unitario))::bigint as precio_promedio_cop,
  (array_agg(round(precio_unitario)::bigint order by fecha desc, numero desc))[1] as precio_ultimo_cop,
  max(fecha) as fecha_ultimo,
  'COP' as moneda,
  'precio_reparacion' as tipo_registro
from clean
group by equipo, categoria_equipo, reparacion
order by categoria_equipo, equipo, reparacion;
