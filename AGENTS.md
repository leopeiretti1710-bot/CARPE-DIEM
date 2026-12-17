# AGENTS.md

## Stack
- Astro + TypeScript + Tailwind CSS + React (`@astrojs/react`) + Three.js (`@react-three/fiber`, `@react-three/drei`) + `zustand` + `lucide-react`.

## Reglas del proyecto
- Prohibido usar Python (`python`, `python3`, `.py`) para cualquier tarea.
- Usar únicamente herramientas nativas de archivo/edición y comandos de Node/npm.
- Antes de instalar o actualizar librerías 3D, verificar la versión de React en `package.json` y asegurar compatibilidad de peer dependencies entre `react`, `@react-three/fiber` y `@react-three/drei`.
- Toda la interfaz y textos visibles van en español.
- Al final de cada fase, correr `npm run build` y corregir cualquier error antes de dar por cerrado el paso.

## Alcance por fases
- **Fase 1 (actual):** base 3D + grilla/editor básico.
- **Fase 2:** catálogo completo + habitación armada + Undo/Redo.
- **Fase 3:** librería 3D interactiva + calendario mensual dinámico.

No implementar la Fase 2 ni la Fase 3 hasta que se soliciten explícitamente.
