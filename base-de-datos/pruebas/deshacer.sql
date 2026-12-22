-- Quita del proyecto de PRUEBAS todo lo que ponen 001, 002 y los datos inventados.
-- Borra toda la actividad guardada: no usarlo nunca en el proyecto real.

begin;
delete from auth.users where email like '%@example.com';
select cron.unschedule('limpiar');
drop view public.notas_que_no_cuadran;
drop table public.registros, public.pasadas, public.errores, public.listones, public.matriculas, public.grupos;
drop function public.entrar, public.abrir_pasada, public.guardar_registro, public.terminar_pasada,
              public.apuntar_error, public.mi_liston, public.nombres_de_mis_alumnos, public.entradas_rechazadas;
drop schema privado cascade;
commit;
