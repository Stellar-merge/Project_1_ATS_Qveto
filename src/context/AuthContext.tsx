"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  apiFetch,
  type AuthUser,
  setStoredToken,
} from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthResponse {
  user: AuthUser;
  token: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<AuthUser>;
  exchangeSupabaseToken: (
    accessToken: string,
    role?: "CANDIDATE" | "HR"
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser }>("/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
      setStoredToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const hydrateSession = async () => {
      try {
        const data = await apiFetch<{ user: AuthUser }>("/auth/me");
        if (active) setUser(data.user);
      } catch {
        // Fallback: check if user has an active Supabase session (when Express is offline)
        try {
          const supabase = createSupabaseBrowserClient();
          const { data } = await supabase.auth.getUser();
          if (active && data.user?.email) {
            const meta = data.user.user_metadata as
              | { full_name?: string; name?: string }
              | undefined;
            setUser({
              id: data.user.id,
              email: data.user.email,
              fullName:
                meta?.full_name ??
                meta?.name ??
                data.user.email.split("@")[0],
              role: "CANDIDATE",
              companyId: null,
            });
          } else if (active) {
            setUser(null);
            setStoredToken(null);
          }
        } catch {
          if (active) {
            setUser(null);
            setStoredToken(null);
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const data = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ fullName, email, password }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      return data.user;
    },
    []
  );

  const exchangeSupabaseToken = useCallback(
    async (accessToken: string, role: "CANDIDATE" | "HR" = "CANDIDATE") => {
      try {
        const data = await apiFetch<AuthResponse>("/auth/supabase-exchange", {
          method: "POST",
          body: JSON.stringify({ accessToken, role }),
        });
        setStoredToken(data.token);
        setUser(data.user);
        return data.user;
      } catch {
        // If Express backend is offline, still hydrate the authenticated Supabase user
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser(accessToken);
        if (!data.user?.email) {
          throw new Error("Unable to verify Google account session.");
        }
        const meta = data.user.user_metadata as
          | { full_name?: string; name?: string }
          | undefined;
        const fallbackUser: AuthUser = {
          id: data.user.id,
          email: data.user.email,
          fullName:
            meta?.full_name ?? meta?.name ?? data.user.email.split("@")[0],
          role,
          companyId: null,
        };
        setUser(fallbackUser);
        return fallbackUser;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // Ignore if backend is offline
    }
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut({ scope: "global" });
    } catch {
      // Ignore if Supabase env is not set
    }
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        exchangeSupabaseToken,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
