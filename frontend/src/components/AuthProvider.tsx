"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { UserProfile, getCurrentUser, logoutUser } from "@/lib/api";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  setUser: (user: UserProfile | null) => void;
  refreshUser: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  setUser: () => {},
  refreshUser: async () => null,
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await getCurrentUser();
      setUser(me);
      return me;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, setUser, refreshUser, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isLoginRoute = pathname === "/login";

  useEffect(() => {
    if (loading) return;
    if (!user && !isLoginRoute) {
      router.replace("/login");
    } else if (user && isLoginRoute) {
      router.replace("/");
    }
  }, [user, loading, isLoginRoute, router]);

  if (loading && !isLoginRoute) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-[#1b4d5c]" />
        <span>Verifying session...</span>
      </div>
    );
  }

  if (!user && !isLoginRoute) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-[#1b4d5c]" />
        <span>Redirecting to sign in...</span>
      </div>
    );
  }

  if (user && isLoginRoute) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-[#1b4d5c]" />
        <span>Opening workspace...</span>
      </div>
    );
  }

  return <>{children}</>;
}
