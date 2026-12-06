import { create } from 'zustand';
import { posthog } from '../lib/posthog';

export interface User {
  id: number;
  email: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
  phone?: string | null;
  profile_image_url?: string | null;
  auth_provider?: string;
  is_phone_verified?: boolean;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  setAuth: (user: User | null, accessToken: string | null) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  setAuth: (user, accessToken) => {
    if (accessToken) {
      localStorage.setItem('scooby_logged_in', 'true');
    } else {
      localStorage.removeItem('scooby_logged_in');
    }
    if (user) {
      posthog.identify(String(user.id), {
        email: user.email,
        name: [user.first_name, user.last_name].filter(Boolean).join(' ') || undefined,
        role: user.role,
      });
    }
    set({ user, accessToken });
  },
  clearAuth: () => {
    localStorage.removeItem('scooby_logged_in');
    posthog.reset();
    set({ user: null, accessToken: null });
  },
}));
