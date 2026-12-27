"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

// Botão oficial "Fazer login com o Google" (Google Identity Services). Só aparece se o
// backend tiver GOOGLE_CLIENT_ID; o token volta para /api/auth/google/, que confere a assinatura.
type GoogleId = {
  initialize: (config: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; context?: string }) => void;
  renderButton: (el: HTMLElement, options: Record<string, string | number>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";
let scriptPromise: Promise<void> | null = null;

function loadScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("gsi"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function GoogleButton({
  mode,
  onSuccess,
  onError,
  note,
}: {
  mode: "signin" | "signup";
  note?: React.ReactNode;
  onSuccess: (user: User) => void;
  onError: (message: string | null) => void;
}) {
  const { setUser } = useAuth();
  const box = useRef<HTMLDivElement>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handlers = useRef({ onSuccess, onError });
  useEffect(() => {
    handlers.current = { onSuccess, onError };
  }, [onSuccess, onError]);

  useEffect(() => {
    let alive = true;
    api<{ client_id: string | null }>("auth/google/config/")
      .then((c) => alive && setClientId(c.client_id))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    loadScript()
      .then(() => {
        const gid = window.google?.accounts.id;
        if (!alive || !gid || !box.current) return;
        gid.initialize({
          client_id: clientId,
          context: mode === "signup" ? "signup" : "signin",
          callback: async ({ credential }) => {
            if (!credential) return;
            setBusy(true);
            handlers.current.onError(null);
            try {
              const u = await api<User>("auth/google/", { method: "POST", body: { credential } });
              setUser(u);
              handlers.current.onSuccess(u);
            } catch (err) {
              handlers.current.onError(err instanceof ApiError ? err.message : "Não foi possível entrar com o Google.");
              setBusy(false);
            }
          },
        });
        gid.renderButton(box.current, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: mode === "signup" ? "signup_with" : "continue_with",
          logo_alignment: "center",
          locale: "pt-BR",
          width: Math.max(200, Math.min(box.current.offsetWidth || 360, 400)),
        });
      })
      .catch(() => alive && setClientId(null));
    return () => {
      alive = false;
    };
  }, [clientId, mode, setUser]);

  if (!clientId) return null;
  return (
    <div className="space-y-5">
      {/* color-scheme claro: com a página em "dark", o iframe do Google ganha fundo branco opaco. */}
      <div
        ref={box}
        aria-busy={busy}
        style={{ colorScheme: "light" }}
        className={`flex min-h-11 justify-center ${busy ? "pointer-events-none opacity-60" : ""}`}
      />
      {note && <p className="-mt-2 text-center text-xs text-white/50">{note}</p>}
      <div className="flex items-center gap-3 text-xs text-white/45" aria-hidden="true">
        <span className="h-px flex-1 bg-white/10" />
        ou com e-mail
        <span className="h-px flex-1 bg-white/10" />
      </div>
    </div>
  );
}
