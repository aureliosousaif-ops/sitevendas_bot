"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft } from "lucide-react";
import { AsyncState } from "@/components/dashboard/ui";
import { TicketThread } from "@/components/dashboard/ticket-thread";
import { useApi } from "@/lib/use-api";
import type { Ticket } from "@/lib/types";

export default function Chamado({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, loading, reload, setData } = useApi<Ticket>(`account/tickets/${encodeURIComponent(id)}/`);
  return (
    <>
      <Link href="/painel/suporte" className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Suporte</Link>
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {data && <TicketThread ticket={data} replyPath={`account/tickets/${data.id}/reply/`} onUpdate={setData} />}
      </AsyncState>
    </>
  );
}
