-- Quita del proyecto de PRUEBAS todo lo que ponen 001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 012, 014, 016, 018, 019, 020 y los datos inventados.
-- Antes, quitar el gancho de Authentication > Hooks: sin su función no se podría crear ninguna cuenta.
-- Borra toda la actividad guardada: no usarlo nunca en el proyecto real.

begin;
delete from auth.users where email like '%@example.com';
select cron.unschedule('limpiar');
select cron.unschedule('limpiar-presencias');
drop view public.notas_que_no_cuadran;
drop table privado.anotaciones_en_la_hoja, privado.pasadas_en_la_hoja, public.puente;
drop table public.caminos, public.anotaciones, public.registros, public.pasadas, public.errores, public.listones, public.matriculas, public.grupos;
drop function public.entrar, public.abrir_pasada, public.guardar_registro, public.terminar_pasada,
              public.apuntar_error, public.mi_liston, public.nombres_de_mis_alumnos, public.entradas_rechazadas,
              public.mi_curso, public.practica, public.uso_de_la_escucha, public.pasadas_de, public.resumen_de_alumnos,
              public.practicando_ahora, public.estoy, public.anotar, public.quitar_anotacion, public.enviar_banco, public.banco_enviado, public.material_cargado, public.leer_material, public.poner_material, public.quitar_material, public.apuntes_del_material, public.apuntar_material, public.puente_anotaciones, public.puente_anotaciones_hechas, public.cargar_lista, public.borrar_alumno, public.dar_de_alta, public.descartar_entrada,
              public.puente_pendientes, public.puente_marcar, public.puente_anotar, public.leer_tabla,
              public.mi_camino, public.poner_camino, public.mi_progreso, public.tengo_reglas, public.dominio_por_concepto, public.repasos_de_la_clase, public.puente_entradas_nuevas, public.puente_entradas_avisadas;
drop schema privado cascade;
commit;
