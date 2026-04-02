import { useEffect, useState } from "react";
import { useLocation } from "wouter";

export function useAuth() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("lce_token"));
  const [userId, setUserId] = useState<number | null>(() => {
    const id = localStorage.getItem("lce_userId");
    return id ? parseInt(id, 10) : null;
  });

  const login = (newToken: string, newUserId: number) => {
    localStorage.setItem("lce_token", newToken);
    localStorage.setItem("lce_userId", newUserId.toString());
    setToken(newToken);
    setUserId(newUserId);
  };

  const logout = () => {
    localStorage.removeItem("lce_token");
    localStorage.removeItem("lce_userId");
    setToken(null);
    setUserId(null);
  };

  return {
    token,
    userId,
    isAuthenticated: !!token && !!userId,
    login,
    logout
  };
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation("/");
    }
  }, [isAuthenticated, setLocation]);

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
