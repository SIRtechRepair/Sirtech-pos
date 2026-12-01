-- ============================================================
-- SIR·TECH POS · 26 · Clave de desbloqueo de las órdenes
-- Ejecutar después de 25_abonos_cuotas.sql.
--
-- Guarda si el equipo entra con patrón o contraseña/PIN y el
-- valor para que el técnico pueda desbloquearlo. Es un dato
-- sensible: la tabla ordenes ya es solo para staff activo.
-- ============================================================

begin;

alter table public.ordenes
  add column if not exists clave_tipo  text,
  add column if not exists clave_valor text;

alter table public.ordenes
  drop constraint if exists ordenes_clave_tipo_check;
alter table public.ordenes
  add constraint ordenes_clave_tipo_check
  check (clave_tipo is null or clave_tipo in ('patron', 'contrasena'));

-- La vista se recrea para que incluya las columnas nuevas.
drop view if exists public.v_ordenes_resumen;
create view public.v_ordenes_resumen
with (security_invoker = true) as
select o.*,
       c.nombre   as cliente_nombre,
       c.telefono as cliente_telefono
  from public.ordenes o
  left join public.clientes c on c.id = o.cliente_id;

grant select on public.v_ordenes_resumen to authenticated;
revoke all on public.v_ordenes_resumen from anon;

notify pgrst, 'reload schema';

commit;
