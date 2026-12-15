# Publicar Recuperación en GitHub Pages

Este proyecto usa Vite + TypeScript. **No publiques los archivos fuente directamente**: GitHub Pages debe recibir el resultado compilado de `dist/`.

## 1. Subir el proyecto
Copia el contenido de este paquete a la raíz del repositorio `Recuperacion` (donde está `package.json`) y haz commit/push a la rama `main`.

## 2. Configurar secretos
En GitHub: Settings → Secrets and variables → Actions → New repository secret. Crea:
- `VITE_SUPABASE_URL`: URL del proyecto Supabase.
- `VITE_SUPABASE_ANON_KEY`: clave anon/publishable de Supabase.

No guardes `service_role`, contraseña de PostgreSQL ni secretos privados como variables `VITE_*`.

## 3. Activar Pages con GitHub Actions
En GitHub: Settings → Pages → Build and deployment → Source: **GitHub Actions**.

## 4. Desplegar
Al hacer push a `main`, el workflow `.github/workflows/deploy.yml` instala dependencias, compila Vite y publica `dist/`. También puedes ejecutarlo desde Actions → Deploy Recuperación to GitHub Pages → Run workflow.

URL esperada: `https://p-renault.github.io/Recuperacion/`

## 5. Diagnóstico
En Actions, abre la ejecución más reciente:
- Si falla en Install dependencies o Build, abre el log y corrige el error indicado.
- Si termina correctamente pero la página queda blanca, abre DevTools (F12) → Console y comparte el primer error rojo.
