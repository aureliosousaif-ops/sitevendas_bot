"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date } from "@/lib/format";
import type { Paginated } from "@/lib/types";

type Log = { id: number; actor: string | null; action: string; target_type: string; target_id: string; metadata: Record<string, unknown>; ip: string | null; created_at: string };

export default function Logs() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Log>>(`admin/audit-logs/?page=${page}`);
  return (
    <>
      <PageHeader title="Logs administrativos" description="Registro de todas as alterações feitas no painel." />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhuma ação registrada ainda.">
        <Table head={["Data", "Usuário", "Ação", "Alvo", "IP", "Detalhes"]}>
          {data?.results.map((l) => (
            <tr key={l.id}>
              <Td className="whitespace-nowrap text-white/55">{date(l.created_at, true)}</Td>
              <Td>{l.actor ?? "sistema"}</Td>
              <Td className="font-mono text-xs">{l.action}</Td>
              <Td className="font-mono text-xs">{l.target_type}#{l.target_id}</Td>
              <Td className="text-white/55">{l.ip ?? "—"}</Td>
              <Td className="max-w-xs truncate font-mono text-[11px] text-white/50">{JSON.stringify(l.metadata)}</Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
