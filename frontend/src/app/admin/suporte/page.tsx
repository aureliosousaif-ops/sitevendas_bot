"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { qs } from "@/lib/api";
import { date } from "@/lib/format";
import type { Paginated, Ticket } from "@/lib/types";

export default function AdminSuporte() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("open");
  const { data, error, loading, reload } = useApi<Paginated<Ticket>>(`admin/tickets/${qs({ page, status })}`);
  return (
    <>
      <PageHeader title="Suporte" action={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white">
          <option value="open">Abertos</option><option value="answered">Respondidos</option><option value="closed">Encerrados</option><option value="">Todos</option>
        </select>
      } />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum chamado nesta lista.">
        <Table head={["Assunto", "Cliente", "Pedido", "Status", "Atualizado"]}>
          {data?.results.map((t) => (
            <tr key={t.id}>
              <Td><Link href={`/admin/suporte/${t.id}`} className="text-white hover:text-blush">{t.subject}</Link></Td>
              <Td>{t.customer?.name} <span className="text-xs text-white/45">{t.customer?.email}</span></Td>
              <Td className="font-mono text-xs">{t.order_number ?? "—"}</Td>
              <Td><StatusBadge status={t.status} label={t.status_label} /></Td>
              <Td className="text-white/55">{date(t.updated_at, true)}</Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
