-- ============================================================
-- SIR·TECH POS · 32 · Equipos para repuestos y despiece
-- Ejecutar después de 31_canceladas_cero.sql.
--
-- - Equipos comprados para despiece.
-- - Piezas disponibles, dañadas, vendidas o usadas en reparaciones.
-- - Venta de piezas sueltas.
-- - Venta interna al negocio de reparaciones con valor asignado.
-- - Recuperación del costo y ganancia por equipo.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Catálogo de componentes
-- ------------------------------------------------------------
create table if not exists public.repuesto_componentes (
  id          bigserial primary key,
  nombre      text not null,
  categoria   text not null default 'Otros',
  tipo_equipo text not null default 'celular'
              check (tipo_equipo in ('celular','tablet','portatil','otro')),
  orden       integer not null default 0,
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);

create unique index if not exists repuesto_componentes_norm_uidx
  on public.repuesto_componentes (tipo_equipo, lower(btrim(nombre)));

insert into public.repuesto_componentes (tipo_equipo, nombre, categoria, orden) values
  ('celular','Pantalla','Pantalla',10),
  ('celular','Batería','Batería',20),
  ('celular','Placa base','Placa',30),
  ('celular','Cámara frontal','Cámara',40),
  ('celular','Cámara trasera','Cámara',50),
  ('celular','Lente de cámara','Cámara',60),
  ('celular','Flex de carga / puerto de carga','Flex',70),
  ('celular','Flex de botones / pulsadores','Flex',80),
  ('celular','Altavoz / parlante','Audio',90),
  ('celular','Auricular','Audio',100),
  ('celular','Micrófono','Audio',110),
  ('celular','Vibrador','Otros',120),
  ('celular','Tapa trasera','Carcasa',130),
  ('celular','Marco / carcasa','Carcasa',140),
  ('celular','Bandeja SIM','Carcasa',150),
  ('celular','Antena / flex de señal','Señal',160),
  ('celular','Face ID / Touch ID','Seguridad',170),
  ('celular','Lector de huella','Seguridad',180),
  ('celular','Cristal trasero','Carcasa',190),
  ('celular','Otros','Otros',999),
  ('tablet','Pantalla','Pantalla',10),
  ('tablet','Batería','Batería',20),
  ('tablet','Placa base','Placa',30),
  ('tablet','Cámara frontal','Cámara',40),
  ('tablet','Cámara trasera','Cámara',50),
  ('tablet','Flex de carga','Flex',60),
  ('tablet','Altavoz','Audio',70),
  ('tablet','Micrófono','Audio',80),
  ('tablet','Tapa trasera','Carcasa',90),
  ('tablet','Marco / carcasa','Carcasa',100),
  ('tablet','Bandeja SIM','Carcasa',110),
  ('tablet','Antena / flex de señal','Señal',120),
  ('tablet','Otros','Otros',999),
  ('portatil','Pantalla','Pantalla',10),
  ('portatil','Batería','Batería',20),
  ('portatil','Placa base','Placa',30),
  ('portatil','Teclado','Entrada',40),
  ('portatil','Trackpad','Entrada',50),
  ('portatil','Bisagras','Carcasa',60),
  ('portatil','Ventilador','Refrigeración',70),
  ('portatil','Disco / SSD / HDD','Almacenamiento',80),
  ('portatil','RAM','Almacenamiento',90),
  ('portatil','Cámara web','Cámara',100),
  ('portatil','Altavoces','Audio',110),
  ('portatil','Carcasa superior','Carcasa',120),
  ('portatil','Carcasa inferior','Carcasa',130),
  ('portatil','Conector de carga / DC jack','Flex',140),
  ('portatil','Flex de video','Flex',150),
  ('portatil','Teclas / botones','Entrada',160),
  ('portatil','Otros','Otros',999),
  ('otro','Placa','Placa',10),
  ('otro','Batería','Batería',20),
  ('otro','Pantalla','Pantalla',30),
  ('otro','Carcasa','Carcasa',40),
  ('otro','Otros','Otros',999)
on conflict do nothing;

-- ------------------------------------------------------------
-- 2. Equipos para repuestos
-- ------------------------------------------------------------
create sequence if not exists public.repuesto_donantes_numero_seq start with 1;

create table if not exists public.repuesto_donantes (
  id                  bigserial primary key,
  numero              integer not null unique
                      default nextval('public.repuesto_donantes_numero_seq'),
  marca               text not null,
  modelo              text not null,
  tipo_equipo         text not null default 'celular'
                      check (tipo_equipo in ('celular','tablet','portatil','otro')),
  imei                text,
  color               text,
  costo               numeric(12,2) not null default 0 check (costo >= 0),
  gastos              numeric(12,2) not null default 0 check (gastos >= 0),
  costo_total         numeric(12,2) generated always as (costo + gastos) stored,
  fecha_compra        date not null default current_date,
  proveedor           text,
  contacto_proveedor  text,
  notas               text,
  estado              text not null default 'activo'
                      check (estado in ('activo','descartado')),
  creado_por          uuid references auth.users(id) on delete set null,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now()
);

alter table public.repuesto_donantes
  add column if not exists costo_total numeric(12,2)
  generated always as (costo + gastos) stored;

create index if not exists repuesto_donantes_fecha_idx
  on public.repuesto_donantes (fecha_compra desc);
create index if not exists repuesto_donantes_estado_idx
  on public.repuesto_donantes (estado);

-- ------------------------------------------------------------
-- 3. Piezas de cada equipo
-- ------------------------------------------------------------
create table if not exists public.repuesto_donante_componentes (
  id              bigserial primary key,
  donante_id      bigint not null references public.repuesto_donantes(id) on delete cascade,
  componente_id   bigint references public.repuesto_componentes(id) on delete set null,
  nombre          text not null,
  categoria       text not null default 'Otros',
  estado          text not null default 'disponible'
                  check (estado in ('disponible','danado','no_incluido','vendido','usado_reparacion')),
  precio_estimado numeric(12,2) not null default 0 check (precio_estimado >= 0),
  nota            text,
  orden           integer not null default 0,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

create unique index if not exists repuesto_donante_componentes_norm_uidx
  on public.repuesto_donante_componentes (donante_id, lower(btrim(nombre)));
create index if not exists repuesto_donante_componentes_donante_idx
  on public.repuesto_donante_componentes (donante_id);
create index if not exists repuesto_donante_componentes_estado_idx
  on public.repuesto_donante_componentes (estado);

-- ------------------------------------------------------------
-- 4. Ventas externas de piezas
-- ------------------------------------------------------------
create sequence if not exists public.repuesto_ventas_numero_seq start with 1;

create table if not exists public.repuesto_ventas (
  id              bigserial primary key,
  numero          integer not null unique
                  default nextval('public.repuesto_ventas_numero_seq'),
  fecha           timestamptz not null default now(),
  cliente_id      bigint references public.clientes(id) on delete set null,
  cliente_nombre  text,
  total           numeric(12,2) not null default 0,
  pagado          numeric(12,2) not null default 0,
  saldo           numeric(12,2) not null default 0,
  estado          text not null default 'pagada'
                  check (estado in ('pagada','por_pagar','cancelada')),
  notas           text,
  creado_por      uuid references auth.users(id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

create index if not exists repuesto_ventas_fecha_idx
  on public.repuesto_ventas (fecha desc);

create table if not exists public.repuesto_venta_items (
  id              bigserial primary key,
  venta_id        bigint not null references public.repuesto_ventas(id) on delete cascade,
  componente_id   bigint not null references public.repuesto_donante_componentes(id) on delete restrict,
  donante_id      bigint not null references public.repuesto_donantes(id) on delete restrict,
  descripcion     text not null,
  precio_unitario numeric(12,2) not null check (precio_unitario > 0),
  cantidad        numeric(10,2) not null default 1 check (cantidad > 0),
  creado_en       timestamptz not null default now(),
  unique (componente_id)
);

create index if not exists repuesto_venta_items_venta_idx
  on public.repuesto_venta_items (venta_id);
create index if not exists repuesto_venta_items_donante_idx
  on public.repuesto_venta_items (donante_id);

create table if not exists public.repuesto_pagos (
  id         bigserial primary key,
  venta_id   bigint not null references public.repuesto_ventas(id) on delete cascade,
  fecha      timestamptz not null default now(),
  monto      numeric(12,2) not null check (monto > 0),
  metodo     text not null default 'efectivo'
             check (metodo in ('efectivo','nequi','transferencia','tarjeta','otro')),
  nota       text,
  usuario    uuid references auth.users(id) on delete set null,
  creado_en  timestamptz not null default now()
);

create index if not exists repuesto_pagos_venta_idx
  on public.repuesto_pagos (venta_id);
create index if not exists repuesto_pagos_fecha_idx
  on public.repuesto_pagos (fecha);

-- ------------------------------------------------------------
-- 5. Columnas nuevas en órdenes de reparación
-- ------------------------------------------------------------
alter table public.orden_items
  add column if not exists origen_repuesto text not null default 'ninguno',
  add column if not exists donante_componente_id bigint
      references public.repuesto_donante_componentes(id) on delete restrict,
  add column if not exists proveedor_repuesto text;

alter table public.orden_items
  drop constraint if exists orden_items_origen_repuesto_chk;
alter table public.orden_items
  add constraint orden_items_origen_repuesto_chk
  check (origen_repuesto in ('ninguno','proveedor','inventario'));

alter table public.orden_items
  drop constraint if exists orden_items_inventario_chk;
alter table public.orden_items
  add constraint orden_items_inventario_chk
  check (
    (origen_repuesto = 'inventario' and donante_componente_id is not null)
    or (origen_repuesto <> 'inventario' and donante_componente_id is null)
  );

alter table public.orden_items
  drop constraint if exists orden_items_inventario_cantidad_chk;
alter table public.orden_items
  add constraint orden_items_inventario_cantidad_chk
  check (origen_repuesto <> 'inventario' or cantidad = 1);

create index if not exists orden_items_donante_componente_idx
  on public.orden_items (donante_componente_id);

-- ------------------------------------------------------------
-- 6. Funciones de totales y estados
-- ------------------------------------------------------------
create or replace function public.trg_repuesto_venta_calc()
returns trigger
language plpgsql
as $$
declare
  v_total  numeric(12,2);
  v_pagado numeric(12,2);
begin
  select coalesce(sum(precio_unitario * cantidad), 0)
    into v_total
    from public.repuesto_venta_items
   where venta_id = new.id;

  select coalesce(sum(monto), 0)
    into v_pagado
    from public.repuesto_pagos
   where venta_id = new.id;

  new.total := v_total;
  new.pagado := v_pagado;
  new.saldo := v_total - v_pagado;

  if new.estado <> 'cancelada' then
    new.estado := case when new.saldo > 0.5 then 'por_pagar' else 'pagada' end;
  end if;

  new.actualizado_en := now();
  return new;
end $$;

drop trigger if exists repuesto_venta_calc on public.repuesto_ventas;
create trigger repuesto_venta_calc
  before insert or update on public.repuesto_ventas
  for each row execute function public.trg_repuesto_venta_calc();

create or replace function public.trg_repuesto_recalc()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_id bigint;
begin
  v_id := coalesce(new.venta_id, old.venta_id);
  update public.repuesto_ventas set actualizado_en = now() where id = v_id;
  return null;
end $$;

drop trigger if exists repuesto_items_recalc on public.repuesto_venta_items;
create trigger repuesto_items_recalc
  after insert or update or delete on public.repuesto_venta_items
  for each row execute function public.trg_repuesto_recalc();

drop trigger if exists repuesto_pagos_recalc on public.repuesto_pagos;
create trigger repuesto_pagos_recalc
  after insert or update or delete on public.repuesto_pagos
  for each row execute function public.trg_repuesto_recalc();

create or replace function public.trg_repuesto_item_estado()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_estado text;
begin
  if tg_op = 'INSERT' then
    select estado into v_estado
      from public.repuesto_donante_componentes
     where id = new.componente_id
     for update;

    if v_estado is null then
      raise exception 'Pieza no encontrada';
    end if;
    if v_estado <> 'disponible' then
      raise exception 'La pieza no está disponible';
    end if;

    update public.repuesto_donante_componentes
       set estado = 'vendido', actualizado_en = now()
     where id = new.componente_id;

    return new;
  elsif tg_op = 'DELETE' then
    update public.repuesto_donante_componentes
       set estado = 'disponible', actualizado_en = now()
     where id = old.componente_id and estado = 'vendido';
    return old;
  end if;

  return null;
end $$;

drop trigger if exists repuesto_item_estado on public.repuesto_venta_items;
create trigger repuesto_item_estado
  before insert or delete on public.repuesto_venta_items
  for each row execute function public.trg_repuesto_item_estado();

create or replace function public.trg_orden_item_repuesto()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_comp record;
begin
  if tg_op = 'INSERT' then
    if new.donante_componente_id is not null then
      select c.*, d.estado as donante_estado
        into v_comp
        from public.repuesto_donante_componentes c
        join public.repuesto_donantes d on d.id = c.donante_id
       where c.id = new.donante_componente_id
       for update of c;

      if not found then
        raise exception 'Pieza no encontrada';
      end if;
      if v_comp.estado <> 'disponible' then
        raise exception 'La pieza no está disponible';
      end if;
      if v_comp.donante_estado <> 'activo' then
        raise exception 'El equipo para repuestos está descartado';
      end if;
      if new.cantidad <> 1 then
        raise exception 'Una pieza del inventario solo puede usarse con cantidad 1';
      end if;

      update public.repuesto_donante_componentes
         set estado = 'usado_reparacion', actualizado_en = now()
       where id = new.donante_componente_id;
    end if;
    return new;

  elsif tg_op = 'UPDATE' then
    if old.donante_componente_id is distinct from new.donante_componente_id then
      if old.donante_componente_id is not null then
        update public.repuesto_donante_componentes
           set estado = 'disponible', actualizado_en = now()
         where id = old.donante_componente_id and estado = 'usado_reparacion';
      end if;

      if new.donante_componente_id is not null then
        select c.*, d.estado as donante_estado
          into v_comp
          from public.repuesto_donante_componentes c
          join public.repuesto_donantes d on d.id = c.donante_id
         where c.id = new.donante_componente_id
         for update of c;

        if not found then
          raise exception 'Pieza no encontrada';
        end if;
        if v_comp.estado <> 'disponible' then
          raise exception 'La pieza no está disponible';
        end if;
        if v_comp.donante_estado <> 'activo' then
          raise exception 'El equipo para repuestos está descartado';
        end if;
        if new.cantidad <> 1 then
          raise exception 'Una pieza del inventario solo puede usarse con cantidad 1';
        end if;

        update public.repuesto_donante_componentes
           set estado = 'usado_reparacion', actualizado_en = now()
         where id = new.donante_componente_id;
      end if;
    elsif new.donante_componente_id is not null and new.cantidad <> 1 then
      raise exception 'Una pieza del inventario solo puede usarse con cantidad 1';
    end if;
    return new;

  elsif tg_op = 'DELETE' then
    if old.donante_componente_id is not null then
      update public.repuesto_donante_componentes
         set estado = 'disponible', actualizado_en = now()
       where id = old.donante_componente_id and estado = 'usado_reparacion';
    end if;
    return old;
  end if;

  return null;
end $$;

drop trigger if exists orden_item_repuesto on public.orden_items;
create trigger orden_item_repuesto
  before insert or update or delete on public.orden_items
  for each row execute function public.trg_orden_item_repuesto();

create or replace function public.trg_touch_actualizado()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

drop trigger if exists repuesto_donantes_touch on public.repuesto_donantes;
create trigger repuesto_donantes_touch
  before update on public.repuesto_donantes
  for each row execute function public.trg_touch_actualizado();

drop trigger if exists repuesto_componentes_touch on public.repuesto_donante_componentes;
create trigger repuesto_componentes_touch
  before update on public.repuesto_donante_componentes
  for each row execute function public.trg_touch_actualizado();

-- ------------------------------------------------------------
-- 7. Vistas
-- ------------------------------------------------------------
create or replace view public.v_repuesto_donantes
with (security_invoker = true) as
with directo as (
  select i.donante_id,
         coalesce(sum(i.precio_unitario * i.cantidad), 0) as total
    from public.repuesto_venta_items i
    join public.repuesto_ventas v on v.id = i.venta_id
   where v.estado <> 'cancelada'
   group by i.donante_id
),
interno as (
  select c.donante_id,
         coalesce(sum(oi.costo_repuestos), 0) as total
    from public.orden_items oi
    join public.repuesto_donante_componentes c on c.id = oi.donante_componente_id
   group by c.donante_id
),
piezas as (
  select donante_id,
         count(*) filter (where estado = 'disponible') as disponibles,
         count(*) filter (where estado = 'vendido') as vendidas,
         count(*) filter (where estado = 'usado_reparacion') as usadas,
         count(*) filter (where estado = 'danado') as danadas,
         count(*) filter (where estado = 'no_incluido') as no_incluidas
    from public.repuesto_donante_componentes
   group by donante_id
)
select d.*,
       coalesce(di.total, 0) as total_directo,
       coalesce(in_.total, 0) as total_reparaciones,
       coalesce(di.total, 0) + coalesce(in_.total, 0) as total_vendido,
       least(coalesce(di.total, 0) + coalesce(in_.total, 0), d.costo_total) as recuperado,
       greatest(coalesce(di.total, 0) + coalesce(in_.total, 0) - d.costo_total, 0) as ganancia,
       greatest(d.costo_total - (coalesce(di.total, 0) + coalesce(in_.total, 0)), 0) as pendiente,
       coalesce(p.disponibles, 0) as piezas_disponibles,
       coalesce(p.vendidas, 0) as piezas_vendidas,
       coalesce(p.usadas, 0) as piezas_usadas,
       coalesce(p.danadas, 0) as piezas_danadas,
       coalesce(p.no_incluidas, 0) as piezas_no_incluidas,
       case
         when d.estado = 'descartado' then 'descartado'
         when coalesce(p.disponibles, 0) > 0 then 'en_despiece'
         else 'agotado'
       end as estado_calc,
       (coalesce(di.total, 0) + coalesce(in_.total, 0) >= d.costo_total) as recuperado_costo
  from public.repuesto_donantes d
  left join directo di on di.donante_id = d.id
  left join interno in_ on in_.donante_id = d.id
  left join piezas p on p.donante_id = d.id;

create or replace view public.v_repuesto_componentes_disponibles
with (security_invoker = true) as
select c.id as componente_id,
       c.nombre as componente,
       c.categoria,
       c.precio_estimado,
       d.id as donante_id,
       d.numero as donante_numero,
       d.marca,
       d.modelo,
       d.tipo_equipo,
       d.costo_total,
       d.fecha_compra,
       coalesce(v.recuperado, 0) as recuperado,
       coalesce(v.pendiente, 0) as pendiente
  from public.repuesto_donante_componentes c
  join public.repuesto_donantes d on d.id = c.donante_id
  left join public.v_repuesto_donantes v on v.id = d.id
 where c.estado = 'disponible'
   and d.estado = 'activo';

create or replace view public.v_repuesto_movimientos
with (security_invoker = true) as
select 'externo'::text as tipo,
       v.id as venta_id,
       v.numero as venta_numero,
       v.fecha,
       v.cliente_nombre as cliente,
       v.cliente_id,
       i.descripcion,
       i.precio_unitario * i.cantidad as valor,
       i.donante_id,
       d.numero as donante_numero,
       d.marca,
       d.modelo,
       null::bigint as orden_id,
       null::integer as orden_numero,
       i.id as item_id,
       i.componente_id
  from public.repuesto_venta_items i
  join public.repuesto_ventas v on v.id = i.venta_id
  join public.repuesto_donantes d on d.id = i.donante_id
 where v.estado <> 'cancelada'
union all
select 'interno'::text,
       null::bigint,
       null::integer,
       oi.creado_en,
       'Reparaciones'::text,
       null::bigint,
       c.nombre,
       oi.costo_repuestos,
       c.donante_id,
       d.numero,
       d.marca,
       d.modelo,
       o.id,
       o.numero,
       oi.id,
       c.id
  from public.orden_items oi
  join public.repuesto_donante_componentes c on c.id = oi.donante_componente_id
  join public.repuesto_donantes d on d.id = c.donante_id
  join public.ordenes o on o.id = oi.orden_id;

-- ------------------------------------------------------------
-- 8. Ganancia realizada en un período
-- ------------------------------------------------------------
create or replace function public.repuestos_ganancia_periodo(
  p_desde timestamptz,
  p_hasta timestamptz
)
returns table (
  ventas_externas numeric,
  ventas_internas numeric,
  ventas_count bigint,
  ganancia numeric,
  costo_pendiente numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with ventas as (
    select i.donante_id, v.fecha, i.precio_unitario * i.cantidad as valor
      from public.repuesto_venta_items i
      join public.repuesto_ventas v on v.id = i.venta_id
     where v.estado <> 'cancelada'
    union all
    select c.donante_id, oi.creado_en, oi.costo_repuestos
      from public.orden_items oi
      join public.repuesto_donante_componentes c on c.id = oi.donante_componente_id
  ),
  por_donante as (
    select d.id, d.costo_total, d.estado,
           coalesce(sum(case when v.fecha < p_desde then v.valor else 0 end), 0) as antes,
           coalesce(sum(case when v.fecha >= p_desde and v.fecha < p_hasta then v.valor else 0 end), 0) as periodo,
           coalesce(sum(v.valor), 0) as total
      from public.repuesto_donantes d
      left join ventas v on v.donante_id = d.id
     group by d.id, d.costo_total, d.estado
  )
  select
    coalesce((
      select sum(i.precio_unitario * i.cantidad)
        from public.repuesto_venta_items i
        join public.repuesto_ventas v on v.id = i.venta_id
       where v.estado <> 'cancelada'
         and v.fecha >= p_desde
         and v.fecha < p_hasta
    ), 0) as ventas_externas,
    coalesce((
      select sum(oi.costo_repuestos)
        from public.orden_items oi
        join public.repuesto_donante_componentes c on c.id = oi.donante_componente_id
       where oi.creado_en >= p_desde
         and oi.creado_en < p_hasta
    ), 0) as ventas_internas,
    coalesce((
      select count(*)
        from public.repuesto_ventas v
       where v.estado <> 'cancelada'
         and v.fecha >= p_desde
         and v.fecha < p_hasta
    ), 0)::bigint as ventas_count,
    coalesce(sum(
      greatest(antes + periodo - d.costo_total, 0)
      - greatest(antes - d.costo_total, 0)
    ), 0) as ganancia,
    coalesce(sum(greatest(d.costo_total - total, 0))
      filter (where d.estado = 'activo'), 0) as costo_pendiente
  from por_donante d;
$$;

-- ------------------------------------------------------------
-- 9. RPCs
-- ------------------------------------------------------------
create or replace function public.crear_donante_repuesto(
  p_donante jsonb,
  p_componentes jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     bigint;
  v_tipo   text;
  v_comp   jsonb;
  v_nombre text;
  v_estado text;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if nullif(trim(p_donante->>'marca'), '') is null then
    raise exception 'Escribe la marca';
  end if;
  if nullif(trim(p_donante->>'modelo'), '') is null then
    raise exception 'Escribe el modelo';
  end if;

  v_tipo := coalesce(nullif(p_donante->>'tipo_equipo', ''), 'celular');
  if v_tipo not in ('celular', 'tablet', 'portatil', 'otro') then
    raise exception 'Tipo de equipo inválido';
  end if;
  if coalesce((p_donante->>'costo')::numeric, 0) < 0
     or coalesce((p_donante->>'gastos')::numeric, 0) < 0 then
    raise exception 'El costo no puede ser negativo';
  end if;

  insert into public.repuesto_donantes (
    marca, modelo, tipo_equipo, imei, color, costo, gastos,
    fecha_compra, proveedor, contacto_proveedor, notas, creado_por
  ) values (
    upper(trim(p_donante->>'marca')),
    trim(p_donante->>'modelo'),
    v_tipo,
    nullif(trim(p_donante->>'imei'), ''),
    nullif(trim(p_donante->>'color'), ''),
    coalesce((p_donante->>'costo')::numeric, 0),
    coalesce((p_donante->>'gastos')::numeric, 0),
    coalesce(nullif(p_donante->>'fecha_compra', '')::date, current_date),
    nullif(trim(p_donante->>'proveedor'), ''),
    nullif(trim(p_donante->>'contacto_proveedor'), ''),
    nullif(trim(p_donante->>'notas'), ''),
    auth.uid()
  ) returning id into v_id;

  for v_comp in select * from jsonb_array_elements(coalesce(p_componentes, '[]'::jsonb))
  loop
    v_nombre := nullif(trim(v_comp->>'nombre'), '');
    if v_nombre is null then
      continue;
    end if;

    v_estado := coalesce(nullif(v_comp->>'estado', ''), 'disponible');
    if v_estado not in ('disponible', 'danado', 'no_incluido') then
      raise exception 'Estado de pieza inválido: %', v_estado;
    end if;

    insert into public.repuesto_donante_componentes (
      donante_id, componente_id, nombre, categoria, estado,
      precio_estimado, nota, orden
    ) values (
      v_id,
      nullif(v_comp->>'componente_id', '')::bigint,
      trim(v_nombre),
      coalesce(nullif(trim(v_comp->>'categoria'), ''), 'Otros'),
      v_estado,
      coalesce((v_comp->>'precio_estimado')::numeric, 0),
      nullif(trim(v_comp->>'nota'), ''),
      coalesce((v_comp->>'orden')::integer, 0)
    )
    on conflict do nothing;
  end loop;

  return v_id;
end $$;

create or replace function public.actualizar_donante_repuesto(
  p_id bigint,
  p_donante jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo   text;
  v_estado text;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if not exists (select 1 from public.repuesto_donantes where id = p_id) then
    raise exception 'Equipo no encontrado';
  end if;
  if nullif(trim(p_donante->>'marca'), '') is null then
    raise exception 'Escribe la marca';
  end if;
  if nullif(trim(p_donante->>'modelo'), '') is null then
    raise exception 'Escribe el modelo';
  end if;

  v_tipo := coalesce(nullif(p_donante->>'tipo_equipo', ''), 'celular');
  if v_tipo not in ('celular', 'tablet', 'portatil', 'otro') then
    raise exception 'Tipo de equipo inválido';
  end if;

  v_estado := coalesce(nullif(p_donante->>'estado', ''), 'activo');
  if v_estado not in ('activo', 'descartado') then
    raise exception 'Estado de equipo inválido';
  end if;

  update public.repuesto_donantes
     set marca = upper(trim(p_donante->>'marca')),
         modelo = trim(p_donante->>'modelo'),
         tipo_equipo = v_tipo,
         imei = nullif(trim(p_donante->>'imei'), ''),
         color = nullif(trim(p_donante->>'color'), ''),
         costo = coalesce((p_donante->>'costo')::numeric, 0),
         gastos = coalesce((p_donante->>'gastos')::numeric, 0),
         fecha_compra = coalesce(nullif(p_donante->>'fecha_compra', '')::date, current_date),
         proveedor = nullif(trim(p_donante->>'proveedor'), ''),
         contacto_proveedor = nullif(trim(p_donante->>'contacto_proveedor'), ''),
         notas = nullif(trim(p_donante->>'notas'), ''),
         estado = v_estado
   where id = p_id;
end $$;

create or replace function public.actualizar_componente_repuesto(
  p_componente_id bigint,
  p_estado text,
  p_precio_estimado numeric,
  p_nota text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado_actual text;
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  select estado into v_estado_actual
    from public.repuesto_donante_componentes
   where id = p_componente_id
   for update;

  if not found then
    raise exception 'Pieza no encontrada';
  end if;
  if v_estado_actual in ('vendido', 'usado_reparacion') then
    raise exception 'La pieza ya está vendida o usada en una reparación';
  end if;
  if p_estado is null or p_estado not in ('disponible', 'danado', 'no_incluido') then
    raise exception 'Estado inválido';
  end if;

  update public.repuesto_donante_componentes
     set estado = p_estado,
         precio_estimado = greatest(coalesce(p_precio_estimado, 0), 0),
         nota = nullif(trim(p_nota), '')
   where id = p_componente_id;
end $$;

create or replace function public.agregar_componente_repuesto(
  p_donante_id bigint,
  p_nombre text,
  p_categoria text,
  p_precio_estimado numeric,
  p_estado text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id     bigint;
  v_estado text := coalesce(nullif(p_estado, ''), 'disponible');
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if not exists (select 1 from public.repuesto_donantes where id = p_donante_id) then
    raise exception 'Equipo no encontrado';
  end if;
  if nullif(trim(p_nombre), '') is null then
    raise exception 'Escribe el nombre de la pieza';
  end if;
  if v_estado not in ('disponible', 'danado', 'no_incluido') then
    raise exception 'Estado inválido';
  end if;

  insert into public.repuesto_donante_componentes (
    donante_id, nombre, categoria, estado, precio_estimado, orden
  ) values (
    p_donante_id, trim(p_nombre),
    coalesce(nullif(trim(p_categoria), ''), 'Otros'),
    v_estado, greatest(coalesce(p_precio_estimado, 0), 0), 999
  )
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    raise exception 'Ya existe una pieza con ese nombre en este equipo';
  end if;

  return v_id;
end $$;

create or replace function public.marcar_equipo_completo(p_donante_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  update public.repuesto_donante_componentes
     set estado = 'disponible'
   where donante_id = p_donante_id
     and estado in ('danado', 'no_incluido');
end $$;

create or replace function public.vender_repuesto(
  p_componente_id bigint,
  p_precio numeric,
  p_metodo text,
  p_fecha timestamptz,
  p_cliente_id bigint,
  p_cliente_nombre text,
  p_nota text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_comp     record;
  v_venta_id bigint;
  v_cliente  text;
  v_fecha    timestamptz := coalesce(p_fecha, now());
  v_metodo   text := coalesce(nullif(trim(p_metodo), ''), 'efectivo');
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;
  if coalesce(p_precio, 0) <= 0 then
    raise exception 'El precio debe ser mayor a 0';
  end if;
  if v_metodo not in ('efectivo', 'nequi', 'transferencia', 'tarjeta', 'otro') then
    raise exception 'Método de pago inválido';
  end if;

  select c.*, d.marca, d.modelo, d.estado as donante_estado
    into v_comp
    from public.repuesto_donante_componentes c
    join public.repuesto_donantes d on d.id = c.donante_id
   where c.id = p_componente_id
   for update of c;

  if not found then
    raise exception 'Pieza no encontrada';
  end if;
  if v_comp.estado <> 'disponible' then
    raise exception 'La pieza no está disponible';
  end if;
  if v_comp.donante_estado <> 'activo' then
    raise exception 'El equipo para repuestos está descartado';
  end if;

  if p_cliente_id is not null then
    select nombre into v_cliente from public.clientes where id = p_cliente_id;
  end if;
  v_cliente := coalesce(nullif(trim(p_cliente_nombre), ''), v_cliente, 'Cliente ocasional');

  insert into public.repuesto_ventas (
    fecha, cliente_id, cliente_nombre, notas, creado_por
  ) values (
    v_fecha, p_cliente_id, v_cliente, nullif(trim(p_nota), ''), auth.uid()
  ) returning id into v_venta_id;

  insert into public.repuesto_venta_items (
    venta_id, componente_id, donante_id, descripcion, precio_unitario, cantidad
  ) values (
    v_venta_id, v_comp.id, v_comp.donante_id,
    v_comp.marca || ' ' || v_comp.modelo || ' · ' || v_comp.nombre,
    p_precio, 1
  );

  insert into public.repuesto_pagos (
    venta_id, fecha, monto, metodo, nota, usuario
  ) values (
    v_venta_id, v_fecha, p_precio, v_metodo, 'Venta de repuesto', auth.uid()
  );

  return v_venta_id;
end $$;

create or replace function public.eliminar_venta_repuesto(p_venta_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  delete from public.repuesto_ventas where id = p_venta_id;
end $$;

create or replace function public.devolver_pieza_orden_item(p_item_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  update public.orden_items
     set origen_repuesto = 'ninguno',
         donante_componente_id = null,
         proveedor_repuesto = null,
         costo_repuestos = 0
   where id = p_item_id
     and donante_componente_id is not null;
end $$;

create or replace function public.eliminar_donante_repuesto(p_id bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_staff() then
    raise exception 'Sin permisos';
  end if;

  if exists (
    select 1
      from public.repuesto_donante_componentes
     where donante_id = p_id
       and estado in ('vendido', 'usado_reparacion')
  ) then
    raise exception 'No se puede eliminar: tiene piezas vendidas o usadas en reparaciones';
  end if;

  if exists (
    select 1 from public.repuesto_venta_items where donante_id = p_id
  ) then
    raise exception 'No se puede eliminar: tiene ventas registradas';
  end if;

  delete from public.repuesto_donantes where id = p_id;
end $$;

-- ------------------------------------------------------------
-- 10. Seguridad y permisos
-- ------------------------------------------------------------
alter table public.repuesto_componentes          enable row level security;
alter table public.repuesto_donantes             enable row level security;
alter table public.repuesto_donante_componentes  enable row level security;
alter table public.repuesto_ventas               enable row level security;
alter table public.repuesto_venta_items          enable row level security;
alter table public.repuesto_pagos                enable row level security;

drop policy if exists staff_repuesto_componentes on public.repuesto_componentes;
create policy staff_repuesto_componentes on public.repuesto_componentes
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_repuesto_donantes on public.repuesto_donantes;
create policy staff_repuesto_donantes on public.repuesto_donantes
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_repuesto_donante_componentes on public.repuesto_donante_componentes;
create policy staff_repuesto_donante_componentes on public.repuesto_donante_componentes
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_repuesto_ventas on public.repuesto_ventas;
create policy staff_repuesto_ventas on public.repuesto_ventas
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_repuesto_venta_items on public.repuesto_venta_items;
create policy staff_repuesto_venta_items on public.repuesto_venta_items
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

drop policy if exists staff_repuesto_pagos on public.repuesto_pagos;
create policy staff_repuesto_pagos on public.repuesto_pagos
  for all to authenticated using (public.es_staff()) with check (public.es_staff());

grant select, insert, update, delete on public.repuesto_componentes         to authenticated;
grant select, insert, update, delete on public.repuesto_donantes            to authenticated;
grant select, insert, update, delete on public.repuesto_donante_componentes to authenticated;
grant select, insert, update, delete on public.repuesto_ventas              to authenticated;
grant select, insert, update, delete on public.repuesto_venta_items         to authenticated;
grant select, insert, update, delete on public.repuesto_pagos               to authenticated;

grant usage, select on sequence public.repuesto_componentes_id_seq         to authenticated;
grant usage, select on sequence public.repuesto_donantes_id_seq            to authenticated;
grant usage, select on sequence public.repuesto_donantes_numero_seq        to authenticated;
grant usage, select on sequence public.repuesto_donante_componentes_id_seq to authenticated;
grant usage, select on sequence public.repuesto_ventas_id_seq              to authenticated;
grant usage, select on sequence public.repuesto_ventas_numero_seq          to authenticated;
grant usage, select on sequence public.repuesto_venta_items_id_seq         to authenticated;
grant usage, select on sequence public.repuesto_pagos_id_seq               to authenticated;

revoke all on public.repuesto_componentes         from anon;
revoke all on public.repuesto_donantes            from anon;
revoke all on public.repuesto_donante_componentes from anon;
revoke all on public.repuesto_ventas              from anon;
revoke all on public.repuesto_venta_items         from anon;
revoke all on public.repuesto_pagos               from anon;

grant select on public.v_repuesto_donantes to authenticated;
grant select on public.v_repuesto_componentes_disponibles to authenticated;
grant select on public.v_repuesto_movimientos to authenticated;
revoke all on public.v_repuesto_donantes from anon;
revoke all on public.v_repuesto_componentes_disponibles from anon;
revoke all on public.v_repuesto_movimientos from anon;

revoke all on function public.crear_donante_repuesto(jsonb, jsonb) from public, anon;
revoke all on function public.actualizar_donante_repuesto(bigint, jsonb) from public, anon;
revoke all on function public.actualizar_componente_repuesto(bigint, text, numeric, text) from public, anon;
revoke all on function public.agregar_componente_repuesto(bigint, text, text, numeric, text) from public, anon;
revoke all on function public.marcar_equipo_completo(bigint) from public, anon;
revoke all on function public.vender_repuesto(bigint, numeric, text, timestamptz, bigint, text, text) from public, anon;
revoke all on function public.eliminar_venta_repuesto(bigint) from public, anon;
revoke all on function public.devolver_pieza_orden_item(bigint) from public, anon;
revoke all on function public.eliminar_donante_repuesto(bigint) from public, anon;
revoke all on function public.repuestos_ganancia_periodo(timestamptz, timestamptz) from public, anon;

grant execute on function public.crear_donante_repuesto(jsonb, jsonb) to authenticated;
grant execute on function public.actualizar_donante_repuesto(bigint, jsonb) to authenticated;
grant execute on function public.actualizar_componente_repuesto(bigint, text, numeric, text) to authenticated;
grant execute on function public.agregar_componente_repuesto(bigint, text, text, numeric, text) to authenticated;
grant execute on function public.marcar_equipo_completo(bigint) to authenticated;
grant execute on function public.vender_repuesto(bigint, numeric, text, timestamptz, bigint, text, text) to authenticated;
grant execute on function public.eliminar_venta_repuesto(bigint) to authenticated;
grant execute on function public.devolver_pieza_orden_item(bigint) to authenticated;
grant execute on function public.eliminar_donante_repuesto(bigint) to authenticated;
grant execute on function public.repuestos_ganancia_periodo(timestamptz, timestamptz) to authenticated;

-- ------------------------------------------------------------
-- 11. Documentación
-- ------------------------------------------------------------
comment on table public.repuesto_componentes is 'Catálogo de piezas para equipos de despiece.';
comment on table public.repuesto_donantes is 'Equipos comprados para repuestos.';
comment on table public.repuesto_donante_componentes is 'Piezas de cada equipo para repuestos.';
comment on table public.repuesto_ventas is 'Ventas externas de piezas de repuesto.';
comment on table public.repuesto_venta_items is 'Piezas vendidas en cada venta externa.';
comment on table public.repuesto_pagos is 'Pagos de ventas externas de piezas.';

comment on column public.repuesto_donantes.costo_total is 'Costo del equipo más gastos.';
comment on column public.repuesto_donantes.estado is 'Activo o descartado.';
comment on column public.repuesto_donante_componentes.estado is 'Disponible, dañado, no incluido, vendido o usado en reparación.';
comment on column public.repuesto_donante_componentes.precio_estimado is 'Valor de referencia de la pieza.';
comment on column public.orden_items.origen_repuesto is 'Origen del repuesto: ninguno, proveedor o inventario de despiece.';
comment on column public.orden_items.donante_componente_id is 'Pieza del inventario usada en la reparación.';
comment on column public.orden_items.proveedor_repuesto is 'Proveedor del repuesto comprado.';

comment on view public.v_repuesto_donantes is 'Recuperación y ganancia por equipo para repuestos.';
comment on view public.v_repuesto_componentes_disponibles is 'Piezas disponibles para usar en reparaciones.';
comment on view public.v_repuesto_movimientos is 'Ventas externas y usos internos de piezas.';

comment on function public.vender_repuesto(bigint, numeric, text, timestamptz, bigint, text, text)
  is 'Vende una pieza suelta y registra su pago.';
comment on function public.repuestos_ganancia_periodo(timestamptz, timestamptz)
  is 'Ganancia realizada del negocio de repuestos en un período.';

insert into public.migraciones (clave) values ('32_repuestos_donantes')
on conflict (clave) do nothing;

notify pgrst, 'reload schema';

commit;
