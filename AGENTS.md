# AGENTS.md

## Stack
- Astro + TypeScript + Tailwind CSS + React (`@astrojs/react`) + Three.js (`@react-three/fiber`, `@react-three/drei`) + `zustand` + `lucide-react`.

## Reglas del proyecto
- Prohibido usar Python (`python`, `python3`, `.py`) para cualquier tarea.
- Usar únicamente herramientas nativas de archivo/edición y comandos de Node/npm.
- Antes de instalar o actualizar librerías 3D, verificar la versión de React en `package.json` y asegurar compatibilidad de peer dependencies entre `react`, `@react-three/fiber` y `@react-three/drei`.
- Toda la interfaz y textos visibles van en español.
- Cero archivos temporales en el repo: no crear `.tmp-*`, `tmp-smoke-*`, scripts de prueba, capturas, logs ni respaldos; tampoco borrar archivos previos sin permiso.
- Ante un problema (no compila, no se encuentra lo buscado, ambigüedad o error que no se resuelve en 2 intentos), frenar y avisar con archivo, línea, qué pasó y qué decisión hace falta; no seguir probando en silencio ni crear archivos para depurar.
- Al final de cada fase, correr `npm run build` y corregir cualquier error antes de dar por cerrado el paso.

## Alcance por fases
- **Fase 1 (actual):** base 3D + grilla/editor básico.
- **Fase 2:** catálogo completo + habitación armada + Undo/Redo.
- **Fase 3:** librería 3D interactiva + calendario mensual dinámico.

No implementar la Fase 2 ni la Fase 3 hasta que se soliciten explícitamente.

## Cierre automático (Vercel + Supabase)
- Al terminar una tanda cuyo `npm run build` y `npx astro check` hayan pasado sin errores:
  1. Revisar `git status` y `git diff --stat`. Stagear solo archivos reales del proyecto (`src/`, `public/`, `scripts/`, `supabase/`, `AGENTS.md`, config raíz si cambió), excluyendo `.env*`, `_assets/`, `*.zip`, `kenney_furniture-kit/`, `.tmp-*` y `tmp-smoke-*`.
  2. Hacer commit corto y descriptivo y ejecutar `git push` (sin `--force`) para disparar el redeploy automático de Vercel (`https://carpe-diem-psi.vercel.app/`).
  3. Solo si hubo cambios en `supabase/migrations/` o `supabase/functions/`, intentar aplicarlos de forma no interactiva (sin esperar login/TTY): si la CLI no está autenticada, frenar al toque e informar el comando exacto pendiente.
  4. Never re-run `supabase start` ni exponer `.env` / secretos.
  5. Si el build/check falló, NO hacer commit ni push.
