# Recuperación — parche 1.1.1

## Despliegue (importante)
Este ZIP ya contiene el proyecto en la raíz. Extrae **el contenido** directamente en la raíz del repositorio/proyecto de hosting; `package.json` e `index.html` deben quedar al mismo nivel. No configures `recuperacion-patch/` como subcarpeta raíz.

- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

Incluye `vite.config.ts` con `base: './'` para que los recursos funcionen también cuando la aplicación se publica bajo una ruta de proyecto (por ejemplo GitHub Pages).

## Configuración
1. Ejecuta `supabase.sql` en Supabase SQL Editor.
2. En el hosting configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como variables de entorno y vuelve a desplegar.
3. En Supabase → Authentication → Users, crea el usuario autorizado. No existe registro público.
4. Ejecuta `npm install`, `npm run build` y publica el contenido de `dist`.

## Seguridad
La URL de Supabase y la clave anon/publishable son configuración pública del cliente. La protección se aplica mediante Supabase Auth y RLS. Nunca incluyas `service_role`, contraseñas de base de datos ni secretos privados en variables `VITE_*`.

## Funcionalidad
- Login privado con Supabase Auth.
- Sesión persistente y cierre de sesión.
- Ficha diaria con ánimo 1–5 y notas.
- Guardado/actualización por usuario y fecha.
- Tras guardar correctamente, carga los registros y abre la carta de ánimo mensual.
- Carta mensual con gráfico, promedio, días registrados e historial.
