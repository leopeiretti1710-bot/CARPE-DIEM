# Edge Function: `identify-book`

Identifica un libro a partir de una foto (lomo/tapa) usando un modelo de visión y completa metadatos con Open Library / Google Books.

## Qué hace
- Recibe `POST` autenticado (JWT de Supabase) con `{ imageBase64, mimeType, face }`.
- Envía la imagen al proveedor de visión configurado por secrets.
- Devuelve JSON consolidado: `title`, `author`, `isbn`, `pageCount`, `coverUrl`, `description`, `confidence`, `candidates[]`.
- Incluye CORS para `http://localhost:4321` y `https://carpe-diem-psi.vercel.app`.

## Secrets (NUNCA en `.env` público ni en `src/`)
Cargá estos secrets en Supabase (una sola vez):

```bash
npx supabase secrets set GEMINI_API_KEY="TU_API_KEY_DE_GEMINI" --project-ref ofdpjvmnslratygbvfmn
npx supabase secrets set VISION_MODEL="gemini-2.0-flash" --project-ref ofdpjvmnslratygbvfmn
```

Notas:
- `GEMINI_API_KEY` es obligatorio.
- `VISION_MODEL` es opcional (default: `gemini-2.0-flash`). Podés cambiarlo sin tocar código.
- La función usa `SUPABASE_URL` y `SUPABASE_ANON_KEY` inyectados por Supabase automáticamente para validar el JWT del usuario.

## Despliegue
```bash
npx supabase functions deploy identify-book --project-ref ofdpjvmnslratygbvfmn
```

## Seguridad
- La API key vive solo en secrets del servidor (Edge Function). No usar `PUBLIC_*`.
- Requiere usuario autenticado (Authorization Bearer token).
- Si falta el secret o la visión falla, responde con error claro en español para que el cliente haga fallback a edición manual.
