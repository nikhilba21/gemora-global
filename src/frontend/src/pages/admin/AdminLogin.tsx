import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api from "../../lib/api";

const API_BASE =
  (import.meta as { env: Record<string, string> }).env?.VITE_API_URL ||
  "https://gemora-global-2.onrender.com";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slowNotice, setSlowNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [serverStatus, setServerStatus] = useState<"waking" | "ready" | "idle">("waking");

  // Pre-wake Render backend as soon as login page opens
  useEffect(() => {
    let active = true;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 65000);
    fetch(`${API_BASE}/health`, { signal: ctrl.signal })
      .then((r) => {
        if (active && r.ok) setServerStatus("ready");
      })
      .catch(() => {
        if (active) setServerStatus("idle");
      })
      .finally(() => clearTimeout(t));
    return () => {
      active = false;
      ctrl.abort();
      clearTimeout(t);
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSlowNotice(false);

    const slowTimer = setTimeout(() => setSlowNotice(true), 4000);
    const cleanUser = username.trim();

    try {
      let result: { success: boolean; token: string };
      try {
        result = await api.login(cleanUser, password);
      } catch (firstErr: any) {
        const msg = String(firstErr?.message || "");
        const isAuthError = /invalid credentials|401|unauthorized|required/i.test(msg);
        if (isAuthError) throw firstErr;
        // One automatic retry if Render cold-start aborted or returned 502/503
        setSlowNotice(true);
        result = await api.login(cleanUser, password);
      }

      if (result?.success && result?.token) {
        sessionStorage.setItem("adminToken", result.token);
        localStorage.setItem("admin_token", result.token);
        sessionStorage.setItem("adminSession", "true");
        navigate("/admin");
      } else {
        const msg = "Invalid username or password.";
        setErrorMsg(msg);
        toast.error(msg);
      }
    } catch (err: any) {
      const rawMsg = String(err?.message || "");
      let friendly = "Login failed. Please try again.";
      if (/invalid credentials|401|unauthorized/i.test(rawMsg)) {
        friendly = "Wrong username or password.";
      } else if (err?.name === "AbortError" || /abort|timeout/i.test(rawMsg)) {
        friendly =
          "Server wake-up timed out (Render cold start). Please click Sign In again — server is awake now.";
      } else if (/failed to fetch|networkerror|load failed/i.test(rawMsg)) {
        friendly =
          "Server se connect nahi ho paaya (Render server wake ho raha hai ya internet check karein). 5-10 sec baad dubara try karein.";
      } else if (rawMsg) {
        friendly = rawMsg;
      }
      setErrorMsg(friendly);
      toast.error(friendly);
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
      setSlowNotice(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{
        background:
          "radial-gradient(ellipse at 20% 50%, #1A237E 0%, #0d1554 60%, #000a2e 100%)",
      }}
    >
      <div className="relative w-full max-w-md px-4">
        <div className="text-center mb-8">
          <img
            src="/assets/uploads/logo-removebg-preview-1.png"
            alt="Gemora Global"
            style={{ height: "72px", width: "auto", objectFit: "contain" }}
            className="mx-auto mb-4"
          />
          <p className="text-sky-400/60 text-sm tracking-widest uppercase">
            Admin Portal
          </p>
        </div>
        <div
          className="rounded-2xl p-8"
          style={{
            background:
              "linear-gradient(135deg, rgba(26,35,126,0.9) 0%, rgba(13,21,84,0.95) 100%)",
            border: "1px solid rgba(66,165,245,0.25)",
            boxShadow:
              "0 25px 50px rgba(0,0,0,0.5), inset 0 1px 0 rgba(66,165,245,0.1)",
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 className="text-2xl font-bold text-white">Welcome Back</h2>
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full border ${
                serverStatus === "ready"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                  : "bg-amber-500/15 text-amber-200 border-amber-400/30"
              }`}
            >
              {serverStatus === "ready" ? "Server Ready" : "Waking Server..."}
            </span>
          </div>
          <p className="text-sky-400/50 text-sm mb-6">
            Sign in to manage your store
          </p>
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100">
              {errorMsg}
            </div>
          )}
          {slowNotice && loading && (
            <div className="mb-4 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100">
              Server wake up ho raha hai (first request me ~30–50 sec lag sakte hain). Please wait...
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <Label className="text-sky-200/70 text-sm mb-2 block">
                Username
              </Label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
                autoComplete="username"
                className="bg-black/30 border-sky-400/20 text-white placeholder:text-white/30 focus:border-sky-400/60 h-11"
              />
            </div>
            <div>
              <Label className="text-sky-200/70 text-sm mb-2 block">
                Password
              </Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  autoComplete="current-password"
                  className="bg-black/30 border-sky-400/20 text-white placeholder:text-white/30 focus:border-sky-400/60 h-11 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-sky-400/40 hover:text-sky-400/80 text-xs"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 text-base font-semibold mt-2"
              style={{
                background: "linear-gradient(135deg, #42A5F5 0%, #1976D2 100%)",
                color: "#fff",
              }}
            >
              {loading ? (slowNotice ? "Waking Server & Signing in..." : "Signing in...") : "Sign In"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
