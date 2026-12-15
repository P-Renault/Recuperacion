# Recuperación — parche 1.1.0

## Cambios
- Login privado con Supabase Auth (correo y contraseña); no hay registro público.
- Sesión persistente y cierre de sesión.
- Configuración de conexión mediante variables de entorno de despliegue; no se guardan secretos en el navegador.
- Ficha diaria con escala de ánimo 1–5 y notas.
- Al guardar correctamente, se hace upsert por usuario y fecha, se desmonta la ficha y se abre automáticamente la carta de ánimo mensual.
- Carta mensual con gráfico diario, promedio, días registrados y detalle de notas.

## Configuración
1. En Supabase, ejecuta `supabase.sql` en SQL Editor.
2. En Authentication → Users, crea/invita el usuario autorizado. El sistema no ofrece creación pública de cuentas.
3. En el proveedor de despliegue (por ejemplo Vercel), configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y vuelve a desplegar. Para desarrollo local, copia `.env.example` a `.env` y completa los valores.
4. Ejecuta `npm install`, `npm run build` y despliega el contenido de `dist` según tu hosting.

## Seguridad
La URL de Supabase y la clave anon/publishable son configuración pública del cliente; la protección real se aplica mediante Supabase Auth y RLS. No introduzcas `service_role`, contraseñas de base de datos ni secretos privados en variables `VITE_*`, porque Vite las incorpora al bundle del navegador. Los accesos se restringen a usuarios autenticados y cada usuario solo puede leer y modificar sus propios registros.

## Nota de compatibilidad
El parche utiliza la tabla `public.recovery_logs` y añade `mood` y `updated_at` si faltan. La restricción única `(user_id, log_date)` permite guardar o actualizar una sola ficha diaria por usuario. Si tu tabla actual contiene duplicados para una misma fecha/usuario, elimina o consolida esos duplicados antes de crear el índice único.
