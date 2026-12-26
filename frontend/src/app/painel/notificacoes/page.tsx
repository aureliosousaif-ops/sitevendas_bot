"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, btnGhost } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Notification, Paginated } from "@/lib/types";

export default function Notificacoes() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Notification>>(`account/notifications/?page=${page}`);

  async function markAll() {
    try { await api("account/notifications/read-all/", { method: "POST" }); await reload(); toast.success("Tudo marcado como lido."); }
    catch (e) { toast.error((e as Error).message); }
  }
  async function markOne(n: Notification) {
    if (n.is_read) return;
    try { await api(`account/notifications/${n.id}/read/`, { method: "POST" }); await reload(); } catch { /* sem impacto */ }
  }

  return (
    <>
      <PageHeader title="Notificações" action={data && data.count > 0 ? <button onClick={markAll} className={btnGhost}><CheckCheck className="size-4" /> Marcar todas como lidas</button> : undefined} />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhuma notificação." emptyText="Avisos sobre pagamentos, ativações e suporte aparecem aqui.">
        <ul className="space-y-3">
          {data?.results.map((n) => (
            <li key={n.id}>
              <div onMouseEnter={() => markOne(n)} onFocus={() => markOne(n)} className={cn("glow-border rounded-2xl p-5", !n.is_read && "bg-pink/[0.05]")}>
                <div className="flex items-start justify-between gap-4">
                  <p className="flex items-center gap-2 font-medium text-white">{!n.is_read && <span className="size-2 rounded-full bg-pink" aria-label="Não lida" />}{n.title}</p>
                  <span className="shrink-0 text-xs text-white/40">{date(n.created_at, true)}</span>
                </div>
                <p className="mt-1.5 text-sm text-white/65">{n.message}</p>
                {n.link && n.link.startsWith("/") && <Link href={n.link} className="mt-3 inline-block text-sm text-blush hover:text-white">Abrir</Link>}
              </div>
            </li>
          ))}
        </ul>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
