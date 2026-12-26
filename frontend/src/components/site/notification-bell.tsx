"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Notification } from "@/lib/types";

type Summary = { unread: number; latest: Notification[] };
const POLL_MS = 30_000;

/**
 * Sino de notificações: mostra quantas não lidas há, abre as mais recentes e avisa com um toast quando chega uma nova.
 * Consulta o servidor a cada 30 s só com a aba visível (e na volta para a aba).
 */
export function NotificationBell({ className, align = "right" }: { className?: string; align?: "left" | "right" }) {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<Summary | null>(null);
  const [open, setOpen] = useState(false);
  const seen = useRef<number | null>(null); // maior id já visto, para só avisar das novas
  const box = useRef<HTMLDivElement>(null);
  const allHref = "/painel/notificacoes";

  const load = useCallback(async () => {
    try {
      const s = await api<Summary>("account/notifications/summary/");
      const newest = s.latest[0]?.id ?? 0;
      if (seen.current !== null && newest > seen.current) {
        s.latest.filter((n) => n.id > seen.current! && !n.is_read).slice(0, 2).forEach((n) => toast(n.title, { description: n.message }));
      }
      seen.current = Math.max(seen.current ?? 0, newest);
      setData(s);
    } catch {
      /* sem conexão ou sessão expirada: tenta de novo no próximo ciclo */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const first = setTimeout(load, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const unread = data?.unread ?? 0;

  async function openOne(n: Notification) {
    setOpen(false);
    if (!n.is_read) await api(`account/notifications/${n.id}/read/`, { method: "POST" }).catch(() => undefined);
    load();
    if (n.link.startsWith("/")) router.push(n.link);
  }

  async function readAll() {
    await api("account/notifications/read-all/", { method: "POST" }).catch(() => undefined);
    load();
  }

  return (
    <div ref={box} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); if (!open) load(); }}
        aria-expanded={open}
        aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"}
        className="relative inline-flex size-10 items-center justify-center rounded-md text-white/70 hover:bg-white/5 hover:text-white"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-pink px-1 text-[10px] font-bold leading-[18px] text-white" aria-hidden>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className={cn("absolute top-12 z-50 w-[min(92vw,360px)]", align === "right" ? "right-0" : "left-0")} role="dialog" aria-label="Notificações recentes">
          {/* .hud tem position própria (fora das camadas do Tailwind); o posicionamento fica neste contêiner. */}
          <div className="hud hud-hot"><div className="hud-in">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <p className="font-display font-semibold text-white">Notificações</p>
              {unread > 0 && (
                <button type="button" onClick={readAll} className="inline-flex h-9 items-center gap-1.5 text-xs text-blush hover:text-white">
                  <CheckCheck className="size-4" /> Marcar todas como lidas
                </button>
              )}
            </div>
            {data && data.latest.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-white/50">Nenhuma notificação por enquanto.</p>
            ) : (
              <ul className="max-h-[60vh] overflow-y-auto">
                {data?.latest.map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => openOne(n)} className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-white/[0.04]", !n.is_read && "bg-pink/[0.06]")}>
                      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-pink")} aria-label={n.is_read ? undefined : "Não lida"} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-white">{n.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-white/60">{n.message}</span>
                        <span className="mt-1 block text-[11px] text-white/35">{date(n.created_at, true)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link href={allHref} onClick={() => setOpen(false)} className="block border-t border-white/[0.07] px-4 py-3 text-center text-sm font-semibold text-blush hover:text-white">
              Ver todas
            </Link>
          </div></div>
        </div>
      )}
    </div>
  );
}
