"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AsyncState } from "@/components/dashboard/ui";
import { TicketThread } from "@/components/dashboard/ticket-thread";
import { useApi } from "@/lib/use-api";
import { api } from "@/lib/api";
import type { Ticket } from "@/lib/types";

export default function AdminChamado({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, loading, reload, setData } = useApi<Ticket>(`admin/tickets/${encodeURIComponent(id)}/`);
  async function setStatus(status: string) {
    try { setData(await api<Ticket>(`admin/tickets/${id}/`, { method: "PATCH", body: { status } })); toast.success("Status atualizado."); }
    catch (e) { toast.error((e as Error).message); }
  }
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link href="/admin/suporte" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Suporte</Link>
        {data && (
          <select value={data.status} onChange={(e) => setStatus(e.target.value)} aria-label="Status do chamado" className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white">
            <option value="open">Aberto</option><option value="answered">Respondido</option><option value="closed">Encerrado</option>
          </select>
        )}
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {data && <TicketThread ticket={data} replyPath={`admin/tickets/${data.id}/reply/`} onUpdate={setData} staffView />}
      </AsyncState>
    </>
  );
}
