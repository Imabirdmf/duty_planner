import { useCallback, useEffect, useRef, useState } from "react";
import api, { SESSION_EXPIRED_EVENT } from "./api/api.js";

export function useAuth() {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // True after a signed-in session ran out (refresh token rejected too).
  const [sessionExpired, setSessionExpired] = useState(false);
  const isAuthenticatedRef = useRef(false);
  isAuthenticatedRef.current = isAuthenticated;

  useEffect(() => {
    const onExpired = () => {
      // Guests also get 401s (e.g. the initial session check): not "expired".
      if (!isAuthenticatedRef.current) return;
      setUser(null);
      setIsAuthenticated(false);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  // Проверяем сессию при загрузке приложения
  const checkAuth = useCallback(async () => {
    try {
      const res = await api.get("/auth/user/");
      setUser(res.data);
      setIsAuthenticated(true);
      setSessionExpired(false);
    } catch {
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);  

  useEffect(() => {
    const handlePageShow = (e) => {
      if (e.persisted) checkAuth();
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [checkAuth]);

  const login = useCallback(async (email, password) => {
    const res = await api.post("/auth/login/", { email, password });
    setUser(res.data.user);
    setIsAuthenticated(true);
    setSessionExpired(false);
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    await api.post("/auth/logout/");
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  return {
    user,
    isAuthenticated,
    isLoading,
    login,
    logout,
    checkAuth,
    sessionExpired,
    clearSessionExpired,
  };
}
