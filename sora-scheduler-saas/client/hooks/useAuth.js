import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { api } from '../utils/api.js';

export const useAuth = create(
  persist(
    (set, get) => ({
      user: null,
      subscription: null,
      credits: 0,
      storage: null,
      isAuthenticated: false,
      isLoading: true,

  // Initialize auth state
  init: async () => {
    set({ isLoading: true });
    try {
      // Use skipRedirect to prevent automatic redirect during init
      const response = await api.request('/users/profile', { skipRedirect: true });
      set({
        user: response.data.user,
        subscription: response.data.subscription,
        credits: response.data.credits,
        storage: response.data.storage,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error) {
      // Clear any stale auth state
      set({
        user: null,
        subscription: null,
        credits: 0,
        storage: null,
        isLoading: false,
        isAuthenticated: false
      });
    }
  },

  // Login
  login: async (email, password) => {
    const { data } = await api.login(email, password);
    set({
      user: data.user,
      subscription: data.subscription,
      isAuthenticated: true,
    });
    // Refresh full profile
    await get().refreshProfile();
  },

  // Register
  register: async (email, password) => {
    const { data } = await api.register(email, password);
    set({
      user: data.user,
      subscription: data.subscription,
      isAuthenticated: true,
    });
    // Refresh full profile
    await get().refreshProfile();
  },

  // Logout
  logout: async () => {
    await api.logout();
    set({
      user: null,
      subscription: null,
      credits: 0,
      storage: null,
      isAuthenticated: false,
    });
  },

  // Refresh profile data
  refreshProfile: async () => {
    try {
      const { data } = await api.getProfile();
      set({
        user: data.user,
        subscription: data.subscription,
        credits: data.credits,
        storage: data.storage,
      });
    } catch (error) {
      console.error('Failed to refresh profile:', error);
    }
  },
    }),
    {
      name: 'sora-auth-storage', // unique name for localStorage key
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        credits: state.credits,
        storage: state.storage,
        subscription: state.subscription
      })
    }
  )
);
