import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.PUBLIC_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const supabaseConfigured = Boolean(url && anonKey);

export const supabaseConfigMessage = supabaseConfigured
  ? ''
  : 'Faltan PUBLIC_SUPABASE_URL o PUBLIC_SUPABASE_ANON_KEY en .env. La app funciona en modo local; para sincronizar con Supabase, completá esas variables y reiniciá el servidor.';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export async function getCurrentUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

export const BOOK_ASSETS_BUCKET = 'book-assets';

export function bookAssetPath(userId: string, bookId: string, face: string, ext = 'webp'): string {
  return `${userId}/books/${bookId}/${face}.${ext}`;
}

export async function uploadBookAsset(
  userId: string,
  bookId: string,
  face: string,
  blob: Blob,
): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error(supabaseConfigMessage);
  const path = bookAssetPath(userId, bookId, face);
  const { error } = await sb.storage.from(BOOK_ASSETS_BUCKET).upload(path, blob, {
    upsert: true,
    contentType: blob.type || 'image/webp',
  });
  if (error) throw error;
  return path;
}

export async function removeBookAsset(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const sb = getSupabase();
  if (!sb) return;
  await sb.storage.from(BOOK_ASSETS_BUCKET).remove([path]);
}

export async function resolveBookAssetUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const sb = getSupabase();
  if (!sb) return null;
  // Primero intentamos URL pública (si el bucket se configuró público).
  const publicUrl = sb.storage.from(BOOK_ASSETS_BUCKET).getPublicUrl(path).data.publicUrl;
  try {
    const response = await fetch(publicUrl, { method: 'HEAD' });
    if (response.ok) return publicUrl;
  } catch {
    // Caemos a signed URL por si el bucket es privado.
  }
  const { data, error } = await sb.storage.from(BOOK_ASSETS_BUCKET).createSignedUrl(path, 60 * 60 * 24 * 7);
  if (error) return null;
  return data.signedUrl;
}
