-- =====================================================================
-- AVISOS DE PEDIDOS Y RESERVACIONES NUEVOS
-- Ejecutar completo en Supabase -> SQL Editor (una sola vez; se puede repetir sin problema).
--
-- Qué hace:
--   1) Activa el tiempo real de pedidos y reservaciones (el panel suena al instante).
--   2) Cuando entra un pedido o una reservación, la base manda un mensaje a tu celular
--      por Telegram y/o ntfy, aunque el panel esté cerrado.
--
-- El mensaje NO lleva nombres ni teléfonos de clientes, solo folio y datos del pedido/reservación.
-- El token y el chat de Telegram NO van en este archivo (se guardan aparte, ver paso 2 al final).
-- =====================================================================

-- 1) Tiempo real para el panel -----------------------------------------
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

-- 2) Llamadas HTTP desde la base (normalmente ya viene activa) -----------
create extension if not exists pg_net;

-- 3) Configuración privada: solo la lee la función de abajo ---------------
create table if not exists public.avisos_config (
  clave text primary key,
  valor text not null
);
alter table public.avisos_config enable row level security;      -- sin políticas: nadie entra por la API
revoke all on public.avisos_config from anon, authenticated;

-- 4) Enviar un aviso (a Telegram y/o ntfy, según lo que esté configurado) -
create or replace function public.enviar_aviso(p_titulo text, p_mensaje text, p_url text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
  v_chat  text;
  v_topic text;
begin
  select valor into v_token from avisos_config where clave = 'telegram_token';
  select valor into v_chat  from avisos_config where clave = 'telegram_chat_id';
  select valor into v_topic from avisos_config where clave = 'ntfy_topic';

  if v_token is not null and v_chat is not null then
    perform net.http_post(
      url     := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
      body    := jsonb_build_object(
                   'chat_id', v_chat,
                   'text', p_titulo || E'\n' || p_mensaje || coalesce(E'\n' || p_url, ''),
                   'disable_web_page_preview', true),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;

  if v_topic is not null then
    perform net.http_post(
      url     := 'https://ntfy.sh/',
      body    := jsonb_strip_nulls(jsonb_build_object(
                   'topic', v_topic,
                   'title', p_titulo,
                   'message', p_mensaje,
                   'click', p_url,
                   'priority', 4,
                   'tags', jsonb_build_array('bell'))),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
end;
$$;

-- 5) Trigger: arma el mensaje al insertar un pedido o una reservación ------
create or replace function public.avisar_nuevo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base   text;
  v_titulo text;
  v_msg    text;
  v_url    text;
  v_n      int;
  v_dias   text[] := array['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
begin
  select valor into v_base from avisos_config where clave = 'url_panel';
  v_base := coalesce(v_base, 'https://oscadoc77.github.io/puerto-escondido/admin.html');

  if tg_table_name = 'pedidos' then
    select coalesce(sum((x->>'cantidad')::int), 0) into v_n
      from jsonb_array_elements(new.detalle::jsonb) x;
    v_titulo := 'Nuevo pedido ' || new.folio;
    v_msg    := v_n || case when v_n = 1 then ' platillo' else ' platillos' end
                || ' · $' || to_char(new.total, 'FM999,990');
    v_url    := v_base || '?folio=' || new.folio;
  else
    v_titulo := 'Nueva reservación ' || new.folio;
    v_msg    := new.personas || case when new.personas = 1 then ' persona' else ' personas' end
                || ' · ' || v_dias[extract(dow from new.fecha::date)::int + 1]
                || ' ' || to_char(new.fecha::date, 'DD/MM')
                || ' ' || left(new.hora::text, 5);
    v_url    := v_base;
  end if;

  perform public.enviar_aviso(v_titulo, v_msg, v_url);
  return new;
exception when others then
  -- Un fallo al avisar nunca debe impedir que se guarde el pedido o la reservación
  raise warning 'avisar_nuevo: %', sqlerrm;
  return new;
end;
$$;

-- Nadie desde el navegador puede llamar a estas funciones (evita que manden mensajes falsos)
revoke execute on function public.enviar_aviso(text, text, text) from public, anon, authenticated;
revoke execute on function public.avisar_nuevo() from public, anon, authenticated;

drop trigger if exists trg_avisar_pedido on public.pedidos;
create trigger trg_avisar_pedido
  after insert on public.pedidos
  for each row execute function public.avisar_nuevo();

drop trigger if exists trg_avisar_reservacion on public.reservaciones;
create trigger trg_avisar_reservacion
  after insert on public.reservaciones
  for each row execute function public.avisar_nuevo();

-- =====================================================================
-- PASO 2 (después de correr todo lo de arriba): elige a dónde llegan los avisos
-- Ejecuta SOLO uno de los dos bloques con tus datos (puedes usar los dos a la vez).
-- No subas estos valores a GitHub ni los compartas: dan acceso para mandar mensajes.
--
-- Opción A - Telegram (varias personas pueden recibirlo si usas un grupo):
--   1. En Telegram busca @BotFather, escribe /newbot, ponle nombre y copia el TOKEN que te da.
--   2. Abre el chat con tu bot nuevo, toca Iniciar y escríbele "hola"
--      (o agrega el bot a un grupo y escribe un mensaje ahí).
--   3. En el navegador abre https://api.telegram.org/bot<TOKEN>/getUpdates
--      y busca "chat":{"id": NUMERO  -> ese NUMERO es el chat_id (en grupos empieza con -).
--
--   insert into public.avisos_config (clave, valor) values
--     ('telegram_token',   'PEGA_AQUI_EL_TOKEN'),
--     ('telegram_chat_id', 'PEGA_AQUI_EL_CHAT_ID')
--   on conflict (clave) do update set valor = excluded.valor;
--
-- Opción B - ntfy (sin cuentas): instala la app "ntfy", toca + y suscríbete al tema
--   que generes con:   select 'pe-' || replace(gen_random_uuid()::text, '-', '');
--
--   insert into public.avisos_config (clave, valor) values
--     ('ntfy_topic', 'PEGA_AQUI_EL_TEMA')
--   on conflict (clave) do update set valor = excluded.valor;
--
-- PRUEBA (manda un aviso sin crear ningún pedido):
--   select public.enviar_aviso('Prueba', 'Si ves esto, los avisos funcionan', null);
--
-- Si no llega: revisa la respuesta del servicio
--   select id, status_code, left(content::text, 200) as respuesta from net._http_response order by id desc limit 5;
--   (401/404 con Telegram = token o chat_id incorrectos)
--
-- Para dejar de recibir avisos:  delete from public.avisos_config
--   where clave in ('telegram_token', 'telegram_chat_id', 'ntfy_topic');
-- =====================================================================
