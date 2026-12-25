import { BookOpen, LogIn, UserPlus, X } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { supabaseConfigured } from '../../lib/supabase';

export function AuthPanel({ onClose, onOpenTutorial }: { onClose: () => void; onOpenTutorial?: () => void }) {
  const email = useAuthStore((s) => s.email);
  const password = useAuthStore((s) => s.password);
  const loading = useAuthStore((s) => s.loading);
  const message = useAuthStore((s) => s.message);
  const setEmail = useAuthStore((s) => s.setEmail);
  const setPassword = useAuthStore((s) => s.setPassword);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/45 sm:items-center">
      <div className="sheet-safe w-full max-w-md rounded-t-3xl bg-[#FBF7FA] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center">
          <div>
            <h2 className="text-lg font-bold text-[#4A3846]">Mi cuenta</h2>
            <p className="text-xs text-[#8A7A86]">Sincronizá tu biblioteca y calendario</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6E5C69]"
            aria-label="Cerrar cuenta"
          >
            <X size={19} />
          </button>
        </div>

        {!supabaseConfigured && (
          <p className="mt-4 rounded-xl bg-[#FFF4DE] px-3 py-2 text-xs leading-relaxed text-[#7A5A2E]">
            Para iniciar sesión, agregá `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` a un archivo
            `.env` y reiniciá el servidor. Mientras tanto, la app funciona en modo local.
          </p>
        )}

        <div className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-[#8A7A86]">
            Correo electrónico
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADDE9] bg-white px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-[#8A7A86]">
            Contraseña
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#EADDE9] bg-white px-3 text-sm"
            />
          </label>
          {message && <p className="rounded-xl bg-[#F4EFF9] px-3 py-2 text-xs text-[#6B4F7C]">{message}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading || !supabaseConfigured}
              onClick={() => void signIn()}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2F6F6A] text-sm font-bold text-white disabled:opacity-50"
            >
              <LogIn size={17} /> Ingresar
            </button>
            <button
              type="button"
              disabled={loading || !supabaseConfigured}
              onClick={() => void signUp()}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F4EFF9] text-sm font-bold text-[#6B4F7C] disabled:opacity-50"
            >
              <UserPlus size={17} /> Crear cuenta
            </button>
          </div>
          <button
            type="button"
            onClick={() => { onClose(); onOpenTutorial?.(); }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#EADDE9] bg-white/70 text-xs font-semibold text-[#6E5C69]"
          >
            <BookOpen size={15} /> Ver tutorial
          </button>
        </div>
      </div>
    </div>
  );
}
