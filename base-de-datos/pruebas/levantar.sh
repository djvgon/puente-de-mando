#!/usr/bin/env bash
# Levanta aquí mismo una copia de las tres piezas de Supabase que usa el registro (base de datos,
# entrada e interfaz de datos) y un buzón de mentira que recoge los correos con código, carga tablas y personas inventadas, y pasa las comprobaciones.
#   REGISTRO=mirror.gcr.io/   para descargar las piezas de un espejo de Docker Hub
#   SEGUIR=1                  para dejarla en marcha al terminar
# Con nombres de archivo detrás, pasa esas comprobaciones en vez de las de permisos.
set -euo pipefail
PRUEBAS=("$@"); [ $# -gt 0 ] && PRUEBAS=("${@/#/$PWD/}")
cd "$(dirname "$0")/.."
[ ${#PRUEBAS[@]} -gt 0 ] || PRUEBAS=(pruebas/permisos.test.mjs)
R="${REGISTRO:-}"; CLAVE="${CLAVE:-$(openssl rand -hex 12)}"; SECRETO="$(openssl rand -hex 32)"; PG="$(openssl rand -hex 12)"

apagar() { docker rm -f registro-bd registro-entrada registro-datos registro-buzon registro-plantilla >/dev/null 2>&1 || true; docker network rm registro >/dev/null 2>&1 || true; }
apagar; [ -n "${SEGUIR:-}" ] || trap apagar EXIT
sql() { docker exec -i -e PGPASSWORD="$PG" registro-bd psql -h localhost -U "${U:-postgres}" -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

docker network create registro >/dev/null
docker run -d --name registro-bd --network registro -e POSTGRES_PASSWORD="$PG" -e JWT_SECRET="$SECRETO" "${R}supabase/postgres:17.6.1.136" >/dev/null
for _ in $(seq 60); do sleep 2; sql -c 'select 1' >/dev/null 2>&1 && break; done
U=supabase_admin sql -c "alter role authenticator password '$PG'" -c "alter role supabase_auth_admin password '$PG'"

docker run -d --name registro-buzon --network registro -p 127.0.0.1:8025:8025 "${R}axllent/mailpit:v1.27" >/dev/null
docker run -d --name registro-plantilla --network registro -v "$PWD/correo:/www:ro" "${R}library/busybox:1.37" httpd -f -h /www >/dev/null

docker run -d --name registro-entrada --network registro -p 127.0.0.1:9999:9999 \
  -e GOTRUE_DB_DRIVER=postgres -e DATABASE_URL="postgres://supabase_auth_admin:$PG@registro-bd:5432/postgres" \
  -e API_EXTERNAL_URL=http://localhost:9999 -e GOTRUE_SITE_URL=http://localhost -e GOTRUE_API_HOST=0.0.0.0 -e PORT=9999 \
  -e GOTRUE_JWT_SECRET="$SECRETO" -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=1000 \
  -e GOTRUE_SMTP_HOST=registro-buzon -e GOTRUE_SMTP_PORT=1025 -e GOTRUE_SMTP_ADMIN_EMAIL=armonizar@example.com -e GOTRUE_SMTP_SENDER_NAME=Armonizar \
  -e GOTRUE_SMTP_MAX_FREQUENCY=4s -e GOTRUE_RATE_LIMIT_EMAIL_SENT=1000 -e GOTRUE_RATE_LIMIT_OTP=1000 -e GOTRUE_MAILER_OTP_LENGTH=6 \
  -e GOTRUE_MAILER_TEMPLATES_CONFIRMATION=http://registro-plantilla/codigo.html -e GOTRUE_MAILER_TEMPLATES_MAGIC_LINK=http://registro-plantilla/codigo.html \
  -e GOTRUE_MAILER_SUBJECTS_CONFIRMATION="Tu código para entrar" -e GOTRUE_MAILER_SUBJECTS_MAGIC_LINK="Tu código para entrar" \
  -e GOTRUE_HOOK_BEFORE_USER_CREATED_ENABLED=true -e GOTRUE_HOOK_BEFORE_USER_CREATED_URI=pg-functions://postgres/privado/puede_tener_cuenta "${R}supabase/gotrue:v2.200.0" >/dev/null
for _ in $(seq 60); do sleep 1; curl -sf http://127.0.0.1:9999/health >/dev/null && break; done

sql < 001-registro.sql
sql < 002-armonizar.sql
sql < 003-profesor.sql
sql < 004-puente.sql
sql < 005-entrada.sql
sql < 006-contrapunto.sql
sql < 006-contrapunto.sql   # pegarlo dos veces no hace nada
sql < 007-reglas.sql
sql < 007-reglas.sql
sql < 008-sin-reglas.sql
sql < 008-sin-reglas.sql
sql < 009-ultimas-respuestas.sql
sql < 009-ultimas-respuestas.sql
sql < 010-presencia.sql >/dev/null   # programar la limpieza contesta con un número
sql < 010-presencia.sql >/dev/null
sql < 012-anotaciones.sql   # 011 está en otra rama, y ninguno de los dos necesita al otro
sql < 012-anotaciones.sql 2>/dev/null
sql < 013-melodia.sql
sql < 013-melodia.sql
sql < 014-banco.sql
sql < 014-banco.sql 2>/dev/null
sql < 016-material.sql         # 015 está en otra rama
sql < 016-material.sql 2>/dev/null
sql < 018-menos-preguntas.sql
sql < 018-menos-preguntas.sql
sql < 019-camino.sql
sql < 019-camino.sql 2>/dev/null
sql < 020-cruces-y-unisonos.sql
sql < 020-cruces-y-unisonos.sql
sed "s/__CLAVE__/$CLAVE/" pruebas/datos-inventados.sql | sql
# La cuenta que en el proyecto de pruebas es la de Diego, aquí inventada.
sql -c "insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, last_sign_in_at, confirmation_token, recovery_token, email_change, email_change_token_new) values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'docente@murciaeduca.es', extensions.crypt('$CLAVE', extensions.gen_salt('bf')), now(), '{}', '{}', now(), now(), now(), '', '', '', '')"
sed "s/__CLAVE__/$CLAVE/" pruebas/clase-inventada.sql | sql

docker run -d --name registro-datos --network registro -p 127.0.0.1:3000:3000 \
  -e PGRST_DB_URI="postgres://authenticator:$PG@registro-bd:5432/postgres" -e PGRST_DB_SCHEMAS=public,graphql_public \
  -e PGRST_DB_EXTRA_SEARCH_PATH=public,extensions -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$SECRETO" "${R}postgrest/postgrest:v14.18" >/dev/null
for _ in $(seq 30); do sleep 1; curl -s http://127.0.0.1:3000/ >/dev/null && break; done

ENTRADA=http://127.0.0.1:9999 DATOS=http://127.0.0.1:3000 CLAVE="$CLAVE" SECRETO="$SECRETO" PG="$PG" BUZON=http://127.0.0.1:8025 node --test "${PRUEBAS[@]}"
