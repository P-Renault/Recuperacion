# Recuperación — parche funcional de ficha diaria y acceso privado

## Qué cambia
- La conexión Supabase se carga automáticamente desde `config.js`; desaparece la solicitud de URL/clave en pantalla.
- Login privado con correo y contraseña de Supabase Auth. No hay registro público.
- Sin sesión válida, la aplicación no muestra los módulos.
- `Guardar ficha del día` guarda en `public.mood_entries` con `upsert` por usuario + fecha.
- El botón muestra `Guardando…`, evita doble clic y solo redirige después de confirmación de Supabase.
- Tras guardar correctamente abre `Carta de ánimo mensual` (vista Análisis mensual).
- Si falla la escritura, mantiene la ficha abierta y muestra el error; no simula éxito.

## Despliegue
1. Ejecuta `supabase_mood_entries_migration.sql` en Supabase → SQL Editor.
2. En Supabase → Authentication → Users, crea/invita el usuario autorizado. El alta pública no está habilitada en la aplicación.
3. Sube el contenido de este paquete a la raíz del repositorio `Recuperacion`, reemplazando los archivos con el mismo nombre.
4. Conserva la publicación actual de GitHub Pages y espera el despliegue.
5. Abre `https://p-renault.github.io/Recuperacion/` y entra con el usuario creado en Supabase.

## Sobre las credenciales
`config.js` contiene la URL del proyecto y la clave publishable/anon, que son credenciales públicas de cliente. Se cargan automáticamente y no se muestran en la interfaz. No son una contraseña ni una clave `service_role`; cualquier persona puede inspeccionarlas desde el navegador. La protección de los datos depende de Supabase Auth y RLS. Nunca coloques la contraseña de PostgreSQL ni `service_role` en este sitio estático.

## Nota de compatibilidad
El sistema conserva los datos locales anteriores en `localStorage`. La escritura de la ficha diaria se hace en la tabla nueva `mood_entries`; la migración no elimina tablas ni registros existentes.
