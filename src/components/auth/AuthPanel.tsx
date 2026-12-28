import type { CSSProperties } from 'react';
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

  const panelStyle: CSSProperties = {
    background: 'linear-gradient(160deg, rgba(255,251,246,0.78), rgba(246,232,220,0.46))',
    border: '1px solid rgba(255,255,255,0.65)',
    boxShadow: '0 24px 60px rgba(74,52,38,0.20), inset 0 1px 0 rgba(255,255,255,0.9)',
    backdropFilter: 'blur(22px)',
    WebkitBackdropFilter: 'blur(22px)',
  };
  const inputStyle: CSSProperties = {
    background: 'rgba(255,255,255,0.45)',
    border: '1px solid rgba(255,255,255,0.65)',
    color: '#3B2F2A',
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/25 backdrop-blur-[2px] sm:items-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet-safe w-full max-w-md rounded-t-[28px] p-6 sm:rounded-[28px]" style={panelStyle}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: '#9A8478' }}>Tu espacio</p>
            <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.01em]" style={{ color: '#3B2F2A' }}>Mi cuenta</h2>
            <p className="mt-1 text-xs" style={{ color: '#7A6257' }}>Sincroniz? tu biblioteca y calendario en la nube.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-[1.03] active:scale-[0.98]"
            style={{ background: 'rgba(255,255,255,0.45)', border: '1px solid rgba(255,255,255,0.6)', color: '#6E5C69' }}
            aria-label="Cerrar cuenta"
          >
            <X size={18} />
          </button>
        </div>

        {!supabaseConfigured && (
          <p className="mt-4 rounded-2xl px-3 py-2.5 text-xs leading-relaxed" style={{ background: 'rgba(255,244,222,0.65)', border: '1px solid rgba(235,210,160,0.45)', color: '#7A5A2E' }}>
            Para iniciar sesi?n, agreg? <code>PUBLIC_SUPABASE_URL</code> y <code>PUBLIC_SUPABASE_ANON_KEY</code> en un archivo <code>.env</code> y reinici? el servidor. Mientras tanto, la app funciona en modo local.
          </p>
        )}

        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: '#8A7568' }}>Correo electr?nico</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="tu@correo.com"
              className="min-h-[48px] w-full rounded-2xl px-4 text-sm outline-none placeholder:text-[#B7A79B]"
              style={inputStyle}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: '#8A7568' }}>Contrase?a</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="????????"
              className="min-h-[48px] w-full rounded-2xl px-4 text-sm outline-none placeholder:text-[#B7A79B]"
              style={inputStyle}
            />
          </label>
          {message && <p className="rounded-2xl px-3 py-2.5 text-xs" style={{ background: 'rgba(255,255,255,0.5)', border: '1px solid rgba(255,255,255,0.6)', color: '#6B4F5A' }}>{message}</p>}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={loading || !supabaseConfigured}
              onClick={() => void signIn()}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-white transition-transform hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, #C96D52, #D8846B)', boxShadow: '0 10px 20px rgba(201,109,82,0.22)' }}
            >
              <LogIn size={17} /> Ingresar
            </button>
            <button
              type="button"
              disabled={loading || !supabaseConfigured}
              onClick={() => void signUp()}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-transform hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50"
              style={{ ...inputStyle, color: '#5A433A' }}
            >
              <UserPlus size={17} /> Crear cuenta
            </button>
          </div>
          <button
            type="button"
            onClick={() => { onClose(); onOpenTutorial?.(); }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition-colors"
            style={{ color: '#7A6257', background: 'transparent' }}
          >
            <BookOpen size={15} /> Ver tutorial de bienvenida
          </button>
        </div>
      </div>
    </div>
  );
}
