-- LA LLAVE DEL PUENTE, en el proyecto REAL. Crea la llave con la que el guion de Google se presenta, y la enseña
-- una sola vez. Cada vez que se ejecuta sale una nueva y la anterior deja de valer.
-- NO hagas captura ni la pegues en ningún chat o documento: va de aquí a las propiedades del guion.
select 'LISTO' as resultado, privado.crear_llave('puente', codigo) as llave from privado.profesores;
