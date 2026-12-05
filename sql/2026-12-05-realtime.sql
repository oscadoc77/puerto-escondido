-- =====================================================================
-- TIEMPO REAL PARA LOS AVISOS DEL PANEL
-- Ejecutar completo en Supabase -> SQL Editor (una sola vez; se puede repetir sin problema).
--
-- Para que el aviso salga en cuanto entra un pedido o una reservación, Supabase tiene que
-- "transmitir" los cambios de esas dos tablas al panel. Este script lo activa.
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array['pedidos', 'reservaciones'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Limpieza: solo hace algo si antes corriste el script de avisos por Telegram/ntfy (ya no se usa)
drop trigger if exists trg_avisar_pedido on public.pedidos;
drop trigger if exists trg_avisar_reservacion on public.reservaciones;
drop function if exists public.avisar_nuevo();
drop function if exists public.enviar_aviso(text, text, text);
drop table if exists public.avisos_config;

-- Verificación (debe devolver las dos tablas):
--   select tablename from pg_publication_tables
--   where pubname = 'supabase_realtime' and tablename in ('pedidos', 'reservaciones');
