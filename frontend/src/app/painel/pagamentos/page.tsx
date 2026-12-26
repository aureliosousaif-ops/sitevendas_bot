"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, money } from "@/lib/format";
import type { Paginated, Payment } from "@/lib/types";

const METHOD: Record<string, string> = { pix: "Pix", checkout: "Mercado Pago", none: "—" };

export default function Pagamentos() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Payment>>(`account/payments/?page=${page}`);
  return (
    <>
      <PageHeader title="Pagamentos" description="Todas as transações processadas pelo Mercado Pago." />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum pagamento registrado ainda.">
        <Table head={["Pedido", "Bot", "Meio", "Valor", "Status", "Data"]}>
          {data?.results.map((p) => (
            <tr key={p.id}>
              <Td className="font-mono text-xs">{p.order_number}</Td>
              <Td>{p.bot_name}</Td>
              <Td>{METHOD[p.method] ?? p.method}</Td>
              <Td>{money(p.amount)}</Td>
              <Td><StatusBadge status={p.status} label={p.status_label} /></Td>
              <Td className="text-white/55">{date(p.approved_at ?? p.created_at, true)}</Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
