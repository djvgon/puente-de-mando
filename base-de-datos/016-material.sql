-- El material del índice de temas que no es público: partituras sin publicar, lo que el profesor dijo de cada fragmento, y sus correcciones.
-- Lo lee solo el profesor, desde su vista. Lo pone al día quien le prepara el material, con una llave propia («material») que solo sirve para
-- las órdenes de este archivo que la piden: no alcanza a nada de los alumnos. Se crea con privado.crear_llave, y crear otra anula la anterior.
-- Se pega después de 004; da igual si están o no las demás. No cambia nada de lo guardado, y pegarlo dos veces no hace nada.
begin;

alter table privado.llaves drop constraint if exists llaves_para_check;
alter table privado.llaves add constraint llaves_para_check check (para in ('puente', 'lectura', 'material'));

create table if not exists privado.material (
  profesor  uuid not null references privado.profesores,
  clave     text not null check (clave ~ '^[A-Za-z0-9_.,-]+(/[A-Za-z0-9_.,-]+){0,2}$' and length(clave) <= 200),    -- «fichas», «dibujos/corales/c01», «partituras/corales/c01»
  huella    text not null check (huella ~ '^[0-9a-f]{16,64}$'),          -- para subir solo lo que ha cambiado
  datos     text not null check (length(datos) between 1 and 3000000),
  puesto_en timestamptz not null default now(),
  primary key (profesor, clave)
);

-- Las correcciones y las peticiones de las fichas. El identificador lo pone el aparato: repetir un envío que se cortó no lo duplica.
create table if not exists privado.material_apuntes (
  profesor    uuid not null references privado.profesores,
  id          text not null check (id ~ '^[A-Za-z0-9-]{1,60}$'),
  datos       jsonb not null check (jsonb_typeof(datos) = 'object'),
  guardado_en timestamptz not null default now(),
  primary key (profesor, id)
);
alter table privado.material         enable row level security;
alter table privado.material_apuntes enable row level security;
revoke all on privado.material, privado.material_apuntes from public, anon, authenticated;

-- ============ Con la llave: cargar y contestar ============

-- Qué hay cargado: { clave: huella }.
create or replace function public.material_cargado() returns json
language plpgsql stable security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_llave('material');
begin
  return (select coalesce(json_object_agg(clave, huella), '{}') from privado.material where profesor = v_yo);
end $$;

-- Lo pedido: { clave: datos }. Lo que no está, no sale.
create or replace function public.leer_material(p_claves text[]) returns json
language plpgsql stable security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_profesor();
begin
  if coalesce(cardinality(p_claves), 0) not between 1 and 50 then
    raise sqlstate 'PT422' using message = 'Se piden entre 1 y 50 cosas cada vez.', detail = 'material_mal';
  end if;
  return (select coalesce(json_object_agg(clave, datos), '{}') from privado.material where profesor = v_yo and clave = any (p_claves));
end $$;

-- p_piezas: [{ clave, huella, datos }]. Entra todo o no entra nada. Devuelve cuántas.
create or replace function public.poner_material(p_piezas json) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo uuid := privado.exigir_llave('material');
  v_n  integer;
begin
  if json_typeof(p_piezas) is distinct from 'array' or json_array_length(p_piezas) not between 1 and 200 or length(p_piezas::text) > 4000000 then
    raise sqlstate 'PT422' using message = 'La carga está vacía, mal formada o es demasiado grande.', detail = 'material_mal';
  end if;
  insert into privado.material (profesor, clave, huella, datos)
    select v_yo, p ->> 'clave', p ->> 'huella', p ->> 'datos' from json_array_elements(p_piezas) p
    on conflict (profesor, clave) do update set huella = excluded.huella, datos = excluded.datos, puesto_en = now();
  get diagnostics v_n = row_count;
  return v_n;
exception when check_violation or not_null_violation or cardinality_violation or invalid_parameter_value then
  raise sqlstate 'PT422' using message = 'Hay una pieza mal formada.', detail = 'material_mal';
end $$;

create or replace function public.quitar_material(p_claves text[]) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo uuid := privado.exigir_llave('material');
  v_n  integer;
begin
  delete from privado.material where profesor = v_yo and clave = any (p_claves) and clave <> 'fichas';
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Contestar una petición pendiente. Lo que el profesor escribió no se toca; si ya la contestó alguien o la retiró él, tampoco. Dice si la ha contestado.
create or replace function public.contestar_material(p_id text, p_situacion text, p_respuesta text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_llave('material');
begin
  if coalesce(p_situacion, '?') not in ('hecha', 'no') or length(coalesce(p_respuesta, '')) not between 1 and 2000 then
    raise sqlstate 'PT422' using message = 'La respuesta está mal formada.', detail = 'apunte_mal';
  end if;
  update privado.material_apuntes set datos = datos || jsonb_build_object('situacion', p_situacion, 'respuesta', p_respuesta)
    where profesor = v_yo and id = p_id and datos ->> 'situacion' = 'pendiente';
  return found;
end $$;

-- Todos los apuntes, cada uno con su identificador dentro. Los leen el profesor y la llave.
create or replace function public.apuntes_del_material() returns json
language plpgsql stable security definer set search_path = ''
as $$
declare v_yo uuid := coalesce(privado.profesor_actual(), privado.exigir_llave('material'));
begin
  return (select coalesce(json_agg(datos || jsonb_build_object('id', id) order by guardado_en, id), '[]') from privado.material_apuntes where profesor = v_yo);
end $$;

create or replace function public.apuntar_material(p_id text, p_datos jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.exigir_profesor();
begin
  if jsonb_typeof(p_datos) is distinct from 'object' or jsonb_typeof(p_datos -> 'de') is distinct from 'string' or jsonb_typeof(p_datos -> 'al') is distinct from 'string' or length(p_datos::text) > 300000 then
    raise sqlstate 'PT422' using message = 'El apunte está mal formado o pesa demasiado.', detail = 'apunte_mal';
  end if;
  insert into privado.material_apuntes (profesor, id, datos) values (v_yo, p_id, p_datos - 'id')
    on conflict (profesor, id) do update set datos = excluded.datos;
  return p_id;
exception when check_violation or not_null_violation then
  raise sqlstate 'PT422' using message = 'El apunte está mal formado.', detail = 'apunte_mal';
end $$;

revoke all on function public.material_cargado(), public.leer_material(text[]), public.poner_material(json), public.quitar_material(text[]),
  public.contestar_material(text, text, text), public.apuntes_del_material(), public.apuntar_material(text, jsonb) from public, anon, authenticated;
grant execute on function public.leer_material(text[]), public.apuntes_del_material(), public.apuntar_material(text, jsonb) to authenticated;
-- Llamarlas puede cualquiera; sin la llave, contestan que no y nada más.
grant execute on function public.material_cargado(), public.poner_material(json), public.quitar_material(text[]), public.contestar_material(text, text, text), public.apuntes_del_material() to anon;

commit;
