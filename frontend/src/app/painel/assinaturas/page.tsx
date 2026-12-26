"use client";

import Link from "next/link";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, periodSuffix } from "@/lib/format";
import type { Subscription } from "@/lib/types";

export default function Assinaturas() {
  const { data, error, loading, reload } = useApi<Subscription[]>("account/subscriptions/");
  return (
    <>
      <PageHeader title="Minhas assinaturas" description="Períodos, validade e status de cada contratação." />
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.length === 0} emptyTitle="Nenhuma assinatura por enquanto." emptyAction={<Link href="/bots" className="text-sm font-semibold text-blush">Ver bots</Link>}>
        <Table head={["Bot", "Plano", "Cobrança", "Início", "Validade", "Status"]}>
          {data?.map((s) => (
            <tr key={s.id}>
              <Td><Link href={`/painel/bots/${s.id}`} className="font-medium text-white hover:text-blush">{s.bot.name}</Link></Td>
              <Td>{s.plan_name}</Td>
              <Td className="text-white/60">{periodSuffix[s.billing_period]}</Td>
              <Td className="text-white/60">{date(s.starts_at)}</Td>
              <Td className="text-white/60">{s.billing_period === "one_time" ? "—" : date(s.expires_at)}</Td>
              <Td><StatusBadge status={s.status} label={s.status_label} /></Td>
            </tr>
          ))}
        </Table>
      </AsyncState>
    </>
  );
}
