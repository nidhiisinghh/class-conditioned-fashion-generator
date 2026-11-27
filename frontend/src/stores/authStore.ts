import { create } from "zustand";
import axios from "axios";
import { User, LoginPayload, SignupPayload } from "@/types";
import { api, setAccessToken } from "@/lib/api";
import { AUTH_DISABLED } from "@/lib/authConfig";
import type { FashionLookId } from "@/components/landing/FashionArtwork";

const PREVIEW_SESSION_KEY = "weave_preview_session";
const PREFS_PREFIX = "weave_studio_prefs_";
let inFlightSessionCheck: Promise<boolean> | null = null;

const DEFAULT_PREVIEW_USER: User = {
  id: "preview-studio-user",
  email: "maya@weave.studio",
  display_name: "Maya Lin",
  role: "designer",
  is_active: true,
  created_at: new Date().toISOString(),
  studio_vibe: "burgundy-dress",
  design_focus: "Everyday Capsule",
};

export interface StudioPreferences {
  studio_vibe?: FashionLookId;
  design_focus?: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  login: (payload: LoginPayload, prefs?: StudioPreferences) => Promise<void>;
  signup: (payload: SignupPayload, prefs?: StudioPreferences) => Promise<void>;
  enterPreviewStudio: (
    customName?: string,
    prefs?: StudioPreferences
  ) => void;
  updateStudioPrefs: (prefs: StudioPreferences) => void;
  logout: () => Promise<void>;
  checkAuthSession: () => Promise<boolean>;
  clearError: () => void;
}

function saveUserPreferences(userId: string, prefs: StudioPreferences) {
  try {
    const key = `${PREFS_PREFIX}${userId}`;
    const existing = loadUserPreferences(userId);
    localStorage.setItem(key, JSON.stringify({ ...existing, ...prefs }));
  } catch {
    // Ignore quota issues
  }
}

function loadUserPreferences(userId: string): StudioPreferences {
  try {
    const raw = localStorage.getItem(`${PREFS_PREFIX}${userId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore parse issues
  }
  return {};
}

function savePreviewUser(user: User) {
  try {
    localStorage.setItem(PREVIEW_SESSION_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota issues
  }
}

function loadPreviewUser(): User {
  try {
    const raw = localStorage.getItem(PREVIEW_SESSION_KEY);
    if (raw) {
      return { ...DEFAULT_PREVIEW_USER, ...JSON.parse(raw) };
    }
  } catch {
    // Fall back gracefully
  }
  return DEFAULT_PREVIEW_USER;
}

function extractErrorMessage(err: unknown, defaultMessage: string): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0 && detail[0].msg) {
      return detail[0].msg;
    }
    if (detail) return JSON.stringify(detail);
    if (err.response?.status === 401) {
      return "Invalid email or password. Please verify your credentials.";
    }
    if (err.response?.status === 409) {
      return "An account with this email address already exists.";
    }
  }
  if (err instanceof Error) return err.message;
  return defaultMessage;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  error: null,

  login: async (payload: LoginPayload, prefs?: StudioPreferences) => {
    set({ isLoading: true, error: null });

    if (AUTH_DISABLED) {
      await new Promise((r) => setTimeout(r, 420));
      const existing = loadPreviewUser();
      const emailPrefix = (payload.email || "maya").split("@")[0];
      const formattedName =
        emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
      const previewUser: User = {
        ...existing,
        email: payload.email || existing.email,
        display_name:
          existing.email === payload.email
            ? existing.display_name
            : formattedName,
        studio_vibe: prefs?.studio_vibe ?? existing.studio_vibe,
        design_focus: prefs?.design_focus ?? existing.design_focus,
      };
      savePreviewUser(previewUser);
      set({
        user: previewUser,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
      });
      return;
    }

    try {
      const data = await api.login({
        email: payload.email.trim(),
        password: payload.password,
      });
      const savedPrefs = loadUserPreferences(data.user.id);
      const activePrefs: StudioPreferences = {
        studio_vibe: prefs?.studio_vibe || savedPrefs.studio_vibe || "burgundy-dress",
        design_focus: prefs?.design_focus || savedPrefs.design_focus || "Everyday Capsule",
      };
      saveUserPreferences(data.user.id, activePrefs);

      const userWithPrefs: User = {
        ...data.user,
        ...activePrefs,
      };

      set({
        user: userWithPrefs,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, "Please check your email and password.");
      set({
        error: msg,
        isLoading: false,
      });
      throw err;
    }
  },

  signup: async (payload: SignupPayload, prefs?: StudioPreferences) => {
    set({ isLoading: true, error: null });

    if (AUTH_DISABLED) {
      await new Promise((r) => setTimeout(r, 480));
      const previewUser: User = {
        id: "preview-studio-user",
        email: payload.email || "designer@weave.studio",
        display_name: payload.display_name.trim() || "Studio Guest",
        role: "designer",
        is_active: true,
        created_at: new Date().toISOString(),
        studio_vibe: prefs?.studio_vibe || "burgundy-dress",
        design_focus: prefs?.design_focus || "Everyday Capsule",
      };
      savePreviewUser(previewUser);
      set({
        user: previewUser,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
      });
      return;
    }

    try {
      const data = await api.signup({
        email: payload.email.trim(),
        password: payload.password,
        display_name: payload.display_name.trim(),
      });
      const activePrefs: StudioPreferences = {
        studio_vibe: prefs?.studio_vibe || "burgundy-dress",
        design_focus: prefs?.design_focus || "Everyday Capsule",
      };
      saveUserPreferences(data.user.id, activePrefs);

      const userWithPrefs: User = {
        ...data.user,
        ...activePrefs,
      };

      set({
        user: userWithPrefs,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, "Could not create your account.");
      set({
        error: msg,
        isLoading: false,
      });
      throw err;
    }
  },

  enterPreviewStudio: (customName?: string, prefs?: StudioPreferences) => {
    const base = loadPreviewUser();
    const previewUser: User = {
      ...base,
      display_name: customName?.trim() || base.display_name,
      studio_vibe: prefs?.studio_vibe ?? base.studio_vibe,
      design_focus: prefs?.design_focus ?? base.design_focus,
    };
    savePreviewUser(previewUser);
    set({
      user: previewUser,
      isAuthenticated: true,
      isLoading: false,
      isInitialized: true,
      error: null,
    });
  },

  updateStudioPrefs: (prefs: StudioPreferences) => {
    const current = get().user;
    if (!current) return;
    const updated: User = { ...current, ...prefs };
    if (current.id) {
      saveUserPreferences(current.id, prefs);
    }
    set({ user: updated });
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      if (!AUTH_DISABLED) {
        await api.logout();
      }
    } catch {
      // Ignore offline logout errors
    } finally {
      setAccessToken(null);
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    }
  },

  checkAuthSession: async (): Promise<boolean> => {
    if (AUTH_DISABLED) {
      const previewUser = loadPreviewUser();
      set({
        user: previewUser,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
      });
      return true;
    }

    if (inFlightSessionCheck) {
      return inFlightSessionCheck;
    }

    set({ isLoading: true });
    inFlightSessionCheck = (async () => {
      try {
        const data = await api.refreshSession();
        const savedPrefs = loadUserPreferences(data.user.id);
        const userWithPrefs: User = {
          ...data.user,
          studio_vibe: savedPrefs.studio_vibe || "burgundy-dress",
          design_focus: savedPrefs.design_focus || "Everyday Capsule",
        };
        set({
          user: userWithPrefs,
          isAuthenticated: true,
          isLoading: false,
          isInitialized: true,
          error: null,
        });
        return true;
      } catch (err: unknown) {
        const isUnauthorized =
          axios.isAxiosError(err) &&
          (err.response?.status === 401 || err.response?.status === 403);

        if (isUnauthorized) {
          setAccessToken(null);
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            isInitialized: true,
          });
          return false;
        }

        // On transient network errors, timeouts, or backend reloads, retain existing session state
        const wasAuthenticated = get().isAuthenticated;
        set({
          isLoading: false,
          isInitialized: true,
        });
        return wasAuthenticated;
      } finally {
        inFlightSessionCheck = null;
      }
    })();

    return inFlightSessionCheck;
  },

  clearError: () => set({ error: null }),
}));
