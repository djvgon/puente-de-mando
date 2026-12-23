-- La entrada con un código que llega al correo. Se pega después de 004. No borra ni cambia nada guardado.
begin;

-- Los correos que puede tener la gente de cada centro: lo que va detrás de la arroba.
alter table privado.centros add column dominios text[] not null default '{}';

-- ============ A quién se le envía un código ============
-- Supabase la llama antes de crear una cuenta (Authentication > Hooks > Before User Created). Sin ella,
-- cualquiera podría hacer que se enviaran correos a direcciones de todo el mundo.
-- Un correo del centro que no está en la lista SÍ recibe código: así queda apuntado que ha intentado
-- entrar, y la página no va diciendo quién está en la lista y quién no.
create function privado.puede_tener_cuenta(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_correo text := lower(event -> 'user' ->> 'email');
begin
  if event -> 'user' -> 'app_metadata' ->> 'provider' is distinct from 'email'   -- con Google no se envía ningún correo
     or exists (select from privado.personas where correo = v_correo)
     or exists (select from privado.centros where split_part(v_correo, '@', 2) = any (dominios)) then
    return '{}';
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'correo_de_fuera'));
end $$;
revoke all on function privado.puede_tener_cuenta(jsonb) from public, anon, authenticated;
grant usage on schema privado to supabase_auth_admin;
grant execute on function privado.puede_tener_cuenta(jsonb) to supabase_auth_admin;

commit;
