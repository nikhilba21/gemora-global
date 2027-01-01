import { Skeleton } from "@/components/ui/skeleton";
import { type ReactNode, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import ErrorBoundary from "./ErrorBoundary";

const API_BASE = (import.meta as { env: Record<string, string> }).env?.VITE_API_URL
  || 'https://gemora-global-2.onrender.com';

export default function AdminGuard({ children }: { children: ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    // 1. Quick check: if sessionStorage says we're logged in, allow immediately
    const session = sessionStorage.getItem("adminSession");
    if (session === "true") {
      setIsAdmin(true);
      setChecked(true);
      return;
    }

    // 2. If no session, check if we have a persisted token in localStorage
    const token = localStorage.getItem("admin_token");
    if (!token) {
      setIsAdmin(false);
      setChecked(true);
      return;
    }

    // 3. Verify the token with the backend (allow generous time for Render cold-start)
    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 55000);
    fetch(`${API_BASE}/api/auth/verify`, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      signal: ctrl.signal,
    })
      .then((res) => {
        if (res.ok) {
          sessionStorage.setItem("adminSession", "true");
          sessionStorage.setItem("adminToken", token);
          setIsAdmin(true);
        } else if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("admin_token");
          setIsAdmin(false);
        } else {
          // Transient 5xx while backend boots — keep token and let page retry
          sessionStorage.setItem("adminSession", "true");
          sessionStorage.setItem("adminToken", token);
          setIsAdmin(true);
        }
      })
      .catch(() => {
        setIsAdmin(false);
      })
      .finally(() => {
        clearTimeout(timeoutId);
        setChecked(true);
      });
  }, []);

  if (!checked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
        <Skeleton className="h-12 w-48" />
        <p className="text-xs text-muted-foreground">Verifying admin session (server wake-up may take a few seconds)...</p>
      </div>
    );
  }

  if (!isAdmin) return <Navigate to="/admin/login" replace />;
  return (
    <ErrorBoundary>
      {children}
    </ErrorBoundary>
  );
}
