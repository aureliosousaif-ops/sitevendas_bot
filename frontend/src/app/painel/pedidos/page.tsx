"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, money } from "@/lib/format";
import type { Order, Paginated } from "@/lib/types";

export default function Pedidos() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Order>>(`orders/?page=${page}`);
  return (
    <>
      <PageHeader title="Histórico de pedidos" />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Você ainda não fez pedidos." emptyAction={<Link href="/bots" className="text-sm font-semibold text-blush">Ver bots</Link>}>
        <Table head={["Pedido", "Bot / plano", "Total", "Status", "Criado em", ""]}>
          {data?.results.map((o) => (
            <tr key={o.id}>
              <Td className="font-mono text-xs">{o.number}</Td>
              <Td>{o.bot_name} <span className="text-white/45">· {o.plan_name}</span></Td>
              <Td>{money(o.total)}</Td>
              <Td><StatusBadge status={o.status} label={o.status_label} /></Td>
              <Td className="text-white/55">{date(o.created_at, true)}</Td>
              <Td><Link href={`/checkout/${o.id}`} className="text-blush hover:text-white">{["pending", "awaiting_payment"].includes(o.status) ? "Pagar" : "Detalhes"}</Link></Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
