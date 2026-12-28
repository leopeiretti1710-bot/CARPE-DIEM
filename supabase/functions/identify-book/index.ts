import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "http://localhost:4321",
  "http://127.0.0.1:4321",
  "https://carpe-diem-psi.vercel.app",
]);

type IdentifyRequest = {
  imageBase64?: string;
  mimeType?: string;
  face?: string;
};

type VisionResult = {
  title: string | null;
  author: string | null;
  isbn: string | null;
  confidence: number;
};

type BookCandidate = {
  title: string;
  author: string;
  isbn: string | null;
  pageCount: number | null;
  coverUrl: string | null;
  description: string | null;
  source: "openlibrary" | "googlebooks";
};

function corsHeaders(origin: string | null): HeadersInit {
  const allowOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "http://localhost:4321";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function json(body: unknown, status = 200, origin: string | null = null): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(origin) });
}

function cleanText(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t : null;
}

function cleanIsbn(v: unknown): string | null {
  const t = cleanText(v);
  if (!t) return null;
  const digits = t.replace(/[^0-9Xx]/g, "").toUpperCase();
  return digits.length >= 10 ? digits : null;
}

function clampConfidence(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 7000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

function parseModelJson(text: string): VisionResult {
  const trimmed = text.trim();
  const direct = trimmed.startsWith("{") ? trimmed : (trimmed.match(/\{[\s\S]*\}/)?.[0] ?? "");
  if (!direct) throw new Error("La IA no devolvió JSON.");
  const obj = JSON.parse(direct);
  return {
    title: cleanText(obj.title),
    author: cleanText(obj.author),
    isbn: cleanIsbn(obj.isbn),
    confidence: clampConfidence(obj.confidence),
  };
}

async function identifyWithGemini(imageBase64: string, mimeType: string): Promise<VisionResult> {
  const apiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
  const model = Deno.env.get("VISION_MODEL")?.trim() || "gemini-2.0-flash";
  if (!apiKey) {
    throw Object.assign(new Error("Falta configurar GEMINI_API_KEY en los secrets de la Edge Function."), { code: "missing_secret" });
  }

  const prompt = [
    "Mirá esta foto de un libro (puede ser lomo, tapa, contratapa o canto).",
    "Leé el texto aunque esté vertical, girado, curvo o con tipografía artística.",
    "Devolvé SOLO JSON válido, sin markdown ni explicación.",
    "Formato exacto:",
    '{"title": string|null, "author": string|null, "isbn": string|null, "confidence": number}',
    "Reglas: confidence entre 0 y 1. Si no estás seguro de un campo, usá null. No inventes datos.",
  ].join(" ");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        role: "user",
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType || "image/jpeg", data: imageBase64 } },
        ],
      }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  }, 15000);

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    if (resp.status === 429) throw Object.assign(new Error("Se alcanzó el límite de la API de visión. Probá de nuevo en un momento."), { code: "rate_limit" });
    if (resp.status === 401 || resp.status === 403) throw Object.assign(new Error("La clave de visión no es válida o no tiene permisos."), { code: "auth" });
    throw new Error(`No se pudo analizar la imagen (${resp.status}). ${errText.slice(0, 120)}`.trim());
  }

  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("La IA no devolvió una lectura clara.");
  return parseModelJson(text);
}

function normalizeCandidate(c: Partial<BookCandidate> | null): BookCandidate | null {
  if (!c) return null;
  const title = cleanText(c.title);
  const author = cleanText(c.author) ?? "Autor desconocido";
  if (!title) return null;
  return {
    title,
    author,
    isbn: cleanIsbn(c.isbn),
    pageCount: typeof c.pageCount === "number" && Number.isFinite(c.pageCount) && c.pageCount > 0 ? Math.round(c.pageCount) : null,
    coverUrl: cleanText(c.coverUrl),
    description: cleanText(c.description),
    source: c.source === "googlebooks" ? "googlebooks" : "openlibrary",
  };
}

async function lookupOpenLibrary(vision: VisionResult): Promise<BookCandidate[]> {
  const out: BookCandidate[] = [];
  try {
    if (vision.isbn) {
      const url = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(vision.isbn)}&format=json&jscmd=data`;
      const resp = await fetchWithTimeout(url, {}, 7000);
      if (resp.ok) {
        const data = await resp.json();
        const key = `ISBN:${vision.isbn}`;
        const book = data?.[key];
        if (book) {
          const c = normalizeCandidate({
            title: book.title,
            author: Array.isArray(book.authors) ? book.authors.map((a: { name?: string }) => a?.name).filter(Boolean).join(", ") : null,
            isbn: vision.isbn,
            pageCount: book.number_of_pages ?? null,
            coverUrl: book.cover?.large ?? book.cover?.medium ?? book.cover?.small ?? null,
            description: typeof book.notes === "string" ? book.notes : (book.subtitle ?? null),
            source: "openlibrary",
          });
          if (c) out.push(c);
        }
      }
    }

    const qParts = [vision.title, vision.author].filter(Boolean).map(String);
    if (qParts.length > 0) {
      const q = encodeURIComponent(qParts.join(" "));
      const resp = await fetchWithTimeout(`https://openlibrary.org/search.json?q=${q}&limit=5&fields=title,author_name,isbn,number_of_pages_median,cover_i,first_sentence`, {}, 7000);
      if (resp.ok) {
        const data = await resp.json();
        const docs = Array.isArray(data?.docs) ? data.docs : [];
        for (const doc of docs) {
          const isbn = Array.isArray(doc.isbn) ? cleanIsbn(doc.isbn.find((x: string) => String(x).replace(/\D/g, "").length === 13) ?? doc.isbn[0]) : null;
          const c = normalizeCandidate({
            title: doc.title,
            author: Array.isArray(doc.author_name) ? doc.author_name.join(", ") : null,
            isbn,
            pageCount: doc.number_of_pages_median ?? null,
            coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
            description: typeof doc.first_sentence === "string" ? doc.first_sentence : Array.isArray(doc.first_sentence) ? doc.first_sentence[0] : null,
            source: "openlibrary",
          });
          if (c) out.push(c);
        }
      }
    }
  } catch {
    // fallback silencioso
  }
  return out;
}

async function lookupGoogleBooks(vision: VisionResult): Promise<BookCandidate[]> {
  const out: BookCandidate[] = [];
  try {
    const terms: string[] = [];
    if (vision.isbn) terms.push(`isbn:${vision.isbn}`);
    if (vision.title) terms.push(`intitle:${vision.title}`);
    if (vision.author) terms.push(`inauthor:${vision.author}`);
    if (terms.length === 0) return out;
    const q = encodeURIComponent(terms.join("+"));
    const resp = await fetchWithTimeout(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=5&printType=books`, {}, 7000);
    if (!resp.ok) return out;
    const data = await resp.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      const v = item?.volumeInfo ?? {};
      const ids = Array.isArray(v.industryIdentifiers) ? v.industryIdentifiers : [];
      const isbn13 = ids.find((x: { type?: string; identifier?: string }) => x?.type === "ISBN_13")?.identifier;
      const isbn10 = ids.find((x: { type?: string; identifier?: string }) => x?.type === "ISBN_10")?.identifier;
      const cover = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? null;
      const c = normalizeCandidate({
        title: v.title,
        author: Array.isArray(v.authors) ? v.authors.join(", ") : null,
        isbn: isbn13 ?? isbn10 ?? null,
        pageCount: v.pageCount ?? null,
        coverUrl: typeof cover === "string" ? cover.replace("http://", "https://") : null,
        description: v.description ?? v.subtitle ?? null,
        source: "googlebooks",
      });
      if (c) out.push(c);
    }
  } catch {
    // fallback silencioso
  }
  return out;
}

function scoreCandidate(c: BookCandidate, vision: VisionResult): number {
  let score = 0;
  const vt = (vision.title ?? "").toLowerCase();
  const va = (vision.author ?? "").toLowerCase();
  const vi = cleanIsbn(vision.isbn);
  if (vi && c.isbn && cleanIsbn(c.isbn) === vi) score += 10;
  if (vt && c.title.toLowerCase().includes(vt)) score += 4;
  if (vt && vt.includes(c.title.toLowerCase())) score += 2;
  if (va && c.author.toLowerCase().includes(va.split(" ")[0] ?? "")) score += 2;
  if (c.coverUrl) score += 0.5;
  if (c.pageCount) score += 0.2;
  return score;
}

function dedupeCandidates(list: BookCandidate[]): BookCandidate[] {
  const seen = new Set<string>();
  const out: BookCandidate[] = [];
  for (const c of list) {
    const key = (cleanIsbn(c.isbn) ?? "") + "|" + c.title.toLowerCase() + "|" + c.author.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

async function lookupMetadata(vision: VisionResult): Promise<BookCandidate[]> {
  const [ol, gb] = await Promise.all([lookupOpenLibrary(vision), lookupGoogleBooks(vision)]);
  const merged = dedupeCandidates([...ol, ...gb]);
  merged.sort((a, b) => scoreCandidate(b, vision) - scoreCandidate(a, vision));
  return merged.slice(0, 3);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405, origin);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!supabaseUrl || !supabaseAnon) {
      return json({ error: "La función no está configurada correctamente en el servidor." }, 500, origin);
    }

    const supabase = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return json({ error: "Necesitás iniciar sesión para identificar libros." }, 401, origin);
    }

    const body = (await req.json().catch(() => ({}))) as IdentifyRequest & { action?: string; url?: string };
    // Modo proxy de portada: evita CORS cuando el cliente necesita el blob para texturizar/subir.
    if (body.action === 'proxy-image') {
      const target = cleanText(body.url);
      if (!target || !/^https?:\/\//i.test(target)) return json({ error: "URL de imagen inv?lida." }, 400, origin);
      try {
        const imgResp = await fetchWithTimeout(target, { headers: { "Accept": "image/*" } }, 7000);
        if (!imgResp.ok) return json({ error: "No se pudo descargar la portada." }, 502, origin);
        const contentType = imgResp.headers.get("content-type") ?? "image/jpeg";
        if (!contentType.startsWith("image/")) return json({ error: "La portada no es una imagen v?lida." }, 415, origin);
        const bytes = new Uint8Array(await imgResp.arrayBuffer());
        if (bytes.byteLength > 2_500_000) return json({ error: "La portada es demasiado grande." }, 413, origin);
        let binary = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        const b64 = btoa(binary);
        return json({ ok: true, mimeType: contentType, imageBase64: b64 }, 200, origin);
      } catch {
        return json({ error: "No se pudo descargar la portada." }, 502, origin);
      }
    }
    const imageBase64 = cleanText(body.imageBase64);
    const mimeType = cleanText(body.mimeType) ?? "image/jpeg";
    if (!imageBase64) return json({ error: "Falta la imagen del lomo." }, 400, origin);
    // límite defensivo (~6MB base64)
    if (imageBase64.length > 8_000_000) return json({ error: "La imagen es demasiado grande. Probá con una foto más liviana." }, 413, origin);

    let vision: VisionResult;
    try {
      vision = await identifyWithGemini(imageBase64, mimeType);
    } catch (e) {
      const err = e as Error & { code?: string };
      const status = err.code === "missing_secret" ? 501 : err.code === "rate_limit" ? 429 : err.code === "auth" ? 502 : 422;
      return json({ error: err.message || "No se pudo leer el lomo.", code: err.code ?? "vision_error" }, status, origin);
    }

    if (!vision.title && !vision.author && !vision.isbn) {
      return json({
        error: "No pudimos leer datos claros del lomo. Probá con más luz o completá el título a mano.",
        code: "no_text",
        vision,
        candidates: [],
      }, 422, origin);
    }

    const candidates = await lookupMetadata(vision);
    const best = candidates[0] ?? null;

    return json({
      ok: true,
      vision,
      title: best?.title ?? vision.title,
      author: best?.author ?? vision.author ?? null,
      isbn: best?.isbn ?? vision.isbn ?? null,
      pageCount: best?.pageCount ?? null,
      coverUrl: best?.coverUrl ?? null,
      description: best?.description ?? null,
      confidence: vision.confidence,
      candidates,
      source: best?.source ?? null,
    }, 200, origin);
  } catch (e) {
    console.error("identify-book error", e);
    return json({ error: "No se pudo identificar el libro en este momento. Podés completar los datos a mano." }, 500, origin);
  }
});
