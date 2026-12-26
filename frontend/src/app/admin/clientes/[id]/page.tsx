"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft } from "lucide-react";
import { AsyncState, Card, StatCard, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, money } from "@/lib/format";
import type { Order, Subscription } from "@/lib/types";

type Customer = { id: number; name: string; email: string; phone: string; date_joined: string; is_active: boolean; orders_count: number; total_spent: string; orders: Order[]; subscriptions: Subscription[] };

export default function Cliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: c, error, loading, reload } = useApi<Customer>(`admin/customers/${encodeURIComponent(id)}/`);
  return (
    <>
      <Link href="/admin/clientes" className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Clientes</Link>
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {c && (
          <div className="space-y-8">
            <div>
              <h1 className="text-2xl font-bold text-white">{c.name || c.email}</h1>
              <p className="mt-1 text-sm text-white/55">{c.email}{c.phone && ` · ${c.phone}`} · cliente desde {date(c.date_joined)} {!c.is_active && <StatusBadge status="suspended" label="Bloqueado" />}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Pedidos" value={c.orders_count} />
              <StatCard label="Total gasto" value={money(c.total_spent)} />
              <StatCard label="Contratações" value={c.subscriptions.length} />
            </div>
            <section>
              <h2 className="mb-3 font-display font-semibold text-white">Pedidos</h2>
              {c.orders.length ? (
                <Table head={["Pedido", "Bot", "Total", "Status", "Data"]}>
                  {c.orders.map((o) => <tr key={o.id}><Td className="font-mono text-xs">{o.number}</Td><Td>{o.bot_name} · {o.plan_name}</Td><Td>{money(o.total)}</Td><Td><StatusBadge status={o.status} label={o.status_label} /></Td><Td className="text-white/55">{date(o.created_at, true)}</Td></tr>)}
                </Table>
              ) : <Card><p className="text-sm text-white/45">Nenhum pedido.</p></Card>}
            </section>
            <section>
              <h2 className="mb-3 font-display font-semibold text-white">Assinaturas</h2>
              {c.subscriptions.length ? (
                <Table head={["Bot", "Plano", "Status", "Validade"]}>
                  {c.subscriptions.map((s) => <tr key={s.id}><Td>{s.bot.name}</Td><Td>{s.plan_name}</Td><Td><StatusBadge status={s.status} label={s.status_label} /></Td><Td className="text-white/55">{date(s.expires_at)}</Td></tr>)}
                </Table>
              ) : <Card><p className="text-sm text-white/45">Nenhuma assinatura.</p></Card>}
            </section>
          </div>
        )}
      </AsyncState>
    </>
  );
}
