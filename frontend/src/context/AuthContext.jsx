/**
 * context/AuthContext.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides authentication state for the photographer's admin panel.
 * Verifies existing sessions on mount via GET /api/admin/me.
 */

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import {
  adminLogin as apiLogin,
  adminLogout as apiLogout,
  getAdminMe,
  revokeAdminSessionKeepalive,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [photographer, setPhotographer]   = useState(null);
  const [authLoading, setAuthLoading]     = useState(true); // initial session check
  const [authError, setAuthError]         = useState(null);
  const tabIdRef = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2)
  );

  // ── Check session on mount ────────────────────────────────────────────────
  useEffect(() => {
    // Clear any legacy persistent token so sessions remain strictly scoped to the active tab
    if (typeof window !== "undefined") {
      localStorage.removeItem("photographer_admin_token");
    }

    // Check tab-scoped session token; skip API call if not present (fresh tab or after tab close)
    const storedToken = typeof window !== "undefined"
      ? sessionStorage.getItem("photographer_admin_token")
      : null;

    if (!storedToken) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const data = await getAdminMe();
        if (!cancelled && sessionStorage.getItem("photographer_admin_token") === storedToken) {
          setPhotographer(data.photographer ?? null);
        }
      } catch {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("photographer_admin_token");
          localStorage.removeItem("photographer_admin_token");
        }
        if (!cancelled) setPhotographer(null);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Auto-logout when tab closes, navigates away, restores from bfcache, or is duplicated ──
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePageHide = () => {
      const token = sessionStorage.getItem("photographer_admin_token");
      if (!token) return;
      revokeAdminSessionKeepalive(token);
      setPhotographer(null);
    };

    const handlePageShow = (event) => {
      if (!event.persisted) return;
      if (!sessionStorage.getItem("photographer_admin_token")) {
        setPhotographer(null);
      }
    };

    let channel = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("photographer_admin_tab_session");

      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;
        const activeToken = sessionStorage.getItem("photographer_admin_token");

        if (
          msg.type === "CLAIM_CHECK" &&
          msg.sender !== tabIdRef.current &&
          activeToken &&
          msg.token === activeToken
        ) {
          channel.postMessage({
            type: "SESSION_ALREADY_CLAIMED",
            token: activeToken,
            target: msg.sender,
          });
        }

        if (
          msg.type === "SESSION_ALREADY_CLAIMED" &&
          msg.target === tabIdRef.current &&
          msg.token === activeToken
        ) {
          sessionStorage.removeItem("photographer_admin_token");
          localStorage.removeItem("photographer_admin_token");
          setPhotographer(null);
        }
      };

      const initialToken = sessionStorage.getItem("photographer_admin_token");
      if (initialToken) {
        channel.postMessage({
          type: "CLAIM_CHECK",
          token: initialToken,
          sender: tabIdRef.current,
        });
      }
    }

    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
      if (channel) channel.close();
    };
  }, []);


  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    setAuthError(null);
    const data = await apiLogin(email, password);
    setPhotographer(data.photographer);
    return data;
  }, []);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setPhotographer(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ photographer, authLoading, authError, setAuthError, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
