-- Al enviar el profesor fragmentos del banco, avisa a GitHub para que los pruebe y los publique enseguida, sin esperar a su horario.
-- La llave de GitHub no va aquí: se guarda cifrada en Supabase (Vault) con el nombre github_armonizar. Solo sirve para lanzar programas
-- de djvgon/armonizar; no puede cambiar su código. Mientras no esté, no se avisa y todo lo demás funciona igual.
-- Se pega después de 014. No cambia nada de lo guardado, y pegarlo dos veces no hace nada.
begin;

create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

create or replace function privado.lanzar_banco() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_llave text;
begin
  select trim(decrypted_secret) into v_llave from vault.decrypted_secrets where name = 'github_armonizar';
  if v_llave is not null then
    perform net.http_post(
      url := 'https://api.github.com/repos/djvgon/armonizar/actions/workflows/publicar-banco.yml/dispatches',
      body := '{"ref": "main"}'::jsonb,
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_llave, 'Accept', 'application/vnd.github+json', 'Content-Type', 'application/json'),
      timeout_milliseconds := 10000);
  end if;
  return null;
exception when others then
  return null;      -- avisar es una comodidad: si falla, el envío se guarda igual
end $$;
revoke all on function privado.lanzar_banco() from public, anon, authenticated;

drop trigger if exists lanzar_banco on privado.banco_enviado;
create trigger lanzar_banco after insert on privado.banco_enviado for each statement execute function privado.lanzar_banco();

commit;
