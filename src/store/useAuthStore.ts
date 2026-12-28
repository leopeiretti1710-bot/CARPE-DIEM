import { create } from 'zustand';
import { getSupabase, supabaseConfigMessage, supabaseConfigured } from '../lib/supabase';
import { useLibraryStore } from './useLibraryStore';

type AuthState = {
  email: string;
  password: string;
  loading: boolean;
  message: string | null;
  setEmail: (email: string) => void;
  setPassword: (password: string) => void;
  setMessage: (message: string | null) => void;
  signIn: () => Promise<void>;
  signUp: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  email: '',
  password: '',
  loading: false,
  message: supabaseConfigured ? null : supabaseConfigMessage,
  setEmail: (email) => set({ email }),
  setPassword: (password) => set({ password }),
  setMessage: (message) => set({ message }),

  signIn: async () => {
    const sb = getSupabase();
    if (!sb) {
      set({ message: supabaseConfigMessage });
      return;
    }
    set({ loading: true, message: null });
    const { error } = await sb.auth.signInWithPassword({ email: get().email, password: get().password });
    set({ loading: false, message: error ? `No se pudo ingresar: ${error.message}` : 'Sesión iniciada.' });
    if (!error) await useLibraryStore.getState().syncFromCloud();
  },

  signUp: async () => {
    const sb = getSupabase();
    if (!sb) {
      set({ message: supabaseConfigMessage });
      return;
    }
    set({ loading: true, message: null });
    const { error } = await sb.auth.signUp({ email: get().email, password: get().password });
    set({
      loading: false,
      message: error ? `No se pudo crear la cuenta: ${error.message}` : 'Cuenta creada. Revisá tu correo si hace falta confirmación.',
    });
    if (!error) await useLibraryStore.getState().syncFromCloud();
  },

  signOut: async () => {
    const sb = getSupabase();
    if (!sb) return;
    await sb.auth.signOut();
    set({ message: 'Cerraste sesión.' });
  },
}));
