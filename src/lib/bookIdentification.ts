import { getSupabase } from './supabase';
import type { BookFace } from '../data/library';

export type IdentifyCandidate = {
  title: string;
  author: string;
  isbn: string | null;
  pageCount: number | null;
  coverUrl: string | null;
  description: string | null;
  source?: 'openlibrary' | 'googlebooks' | null;
};

export type IdentifyBookResult = IdentifyCandidate & {
  ok?: boolean;
  confidence?: number;
  candidates?: IdentifyCandidate[];
  vision?: { title: string | null; author: string | null; isbn: string | null; confidence: number };
  error?: string;
  code?: string;
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function identifyBookFromImage(blob: Blob, face: BookFace): Promise<IdentifyBookResult> {
  const sb = getSupabase();
  if (!sb) {
    return { title: '', author: '', isbn: null, pageCount: null, coverUrl: null, description: null, error: 'La identificación automática necesita Supabase configurado e inicio de sesión.', code: 'no_supabase' };
  }
  const { data: sessionData } = await sb.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) {
    return { title: '', author: '', isbn: null, pageCount: null, coverUrl: null, description: null, error: 'Iniciá sesión para identificar libros automáticamente.', code: 'not_authenticated' };
  }

  const imageBase64 = await blobToBase64(blob);
  const { data, error } = await sb.functions.invoke('identify-book', {
    body: { imageBase64, mimeType: blob.type || 'image/jpeg', face },
  });

  if (error) {
    // supabase-js wraps non-2xx; try to surface server message
    const anyErr = error as unknown as { message?: string; context?: Response };
    let serverMsg: string | undefined;
    try {
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === 'function') {
        const j = await ctx.json();
        serverMsg = typeof j?.error === 'string' ? j.error : undefined;
      }
    } catch {
      // ignore
    }
    return {
      title: '', author: '', isbn: null, pageCount: null, coverUrl: null, description: null,
      error: serverMsg || anyErr.message || 'No se pudo identificar el libro automáticamente.',
      code: 'invoke_error',
    };
  }

  const result = (data ?? {}) as IdentifyBookResult;
  if (result.error && !result.title && !result.candidates?.length) {
    return { ...result, title: result.title ?? '', author: result.author ?? '', isbn: result.isbn ?? null, pageCount: result.pageCount ?? null, coverUrl: result.coverUrl ?? null, description: result.description ?? null };
  }
  return result;
}

export async function fetchImageBlob(url: string): Promise<Blob | null> {
  // 1) Intento directo (funciona si el CDN permite CORS)
  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (resp.ok) {
      const blob = await resp.blob();
      if (blob.type.startsWith('image/')) return blob;
    }
  } catch {
    // seguimos al proxy
  }

  // 2) Fallback: proxy por Edge Function (evita CORS para texturas/guardado)
  try {
    const sb = getSupabase();
    if (!sb) return null;
    const { data, error } = await sb.functions.invoke('identify-book', {
      body: { action: 'proxy-image', url },
    });
    if (error || !data?.imageBase64) return null;
    const mime = typeof data.mimeType === 'string' ? data.mimeType : 'image/jpeg';
    const bin = atob(String(data.imageBase64));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    return blob.type.startsWith('image/') ? blob : null;
  } catch {
    return null;
  }
}

export function normalizeIsbn(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/[^0-9Xx]/g, '').toUpperCase();
  return digits.length >= 10 ? digits : null;
}
