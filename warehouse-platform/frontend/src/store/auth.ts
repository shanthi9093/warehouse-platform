import { create } from 'zustand'
interface User { id: number; email: string; full_name: string; role: string; is_active: boolean }
interface AuthState { user: User | null; isAuthenticated: boolean; login: (user: User, access: string, refresh: string) => void; logout: () => void }
export const useAuthStore = create<AuthState>((set) => ({
  user: (() => { try { const u = localStorage.getItem('user'); return u ? JSON.parse(u) : null } catch { return null } })(),
  isAuthenticated: !!localStorage.getItem('access_token'),
  login: (user, access, refresh) => { localStorage.setItem('access_token', access); localStorage.setItem('refresh_token', refresh); localStorage.setItem('user', JSON.stringify(user)); set({ user, isAuthenticated: true }) },
  logout: () => { localStorage.clear(); set({ user: null, isAuthenticated: false }) },
}))
