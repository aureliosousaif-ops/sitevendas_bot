"use client";

import Link from "next/link";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banknote, Receipt, Repeat, ShoppingBag, Users } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Card, StatCard, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, money } from "@/lib/format";
import type { Order } from "@/lib/types";

type Dashboard = {
  revenue_total: string; revenue_period: string; sales_count: number; sales_period: number;
  customers_count: number; new_customers_period: number; orders_pending: number; subscriptions_active: number;
  revenue_series: { date: string; revenue: string | number; orders: number }[];
  top_bots: { name: string; slug: string; sales: number; revenue: string }[];
  recent_orders: Order[];
};

export default function AdminDashboard() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useApi<Dashboard>(`admin/dashboard/?days=${days}`);
  const series = data?.revenue_series.map((p) => ({ ...p, revenue: Number(p.revenue), label: new Date(p.date + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) })) ?? [];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Somente vendas confirmadas pelo Mercado Pago."
        action={
          <label className="text-sm text-white/60">
            <span className="sr-only">Período</span>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-white">
              <option value={7}>Últimos 7 dias</option>
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
              <option value={365}>Últimos 12 meses</option>
            </select>
          </label>
        }
      />
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Faturamento no período" value={money(data.revenue_period)} hint={`Total: ${money(data.revenue_total)}`} icon={Banknote} />
              <StatCard label="Vendas no período" value={data.sales_period} hint={`Total: ${data.sales_count}`} icon={ShoppingBag} />
              <StatCard label="Clientes" value={data.customers_count} hint={`+${data.new_customers_period} no período`} icon={Users} />
              <StatCard label="Assinaturas ativas" value={data.subscriptions_active} hint={`${data.orders_pending} pedidos aguardando pagamento`} icon={Repeat} />
            </div>
            <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
              <Card>
                <h2 className="font-display font-semibold text-white">Faturamento diário</h2>
                {series.some((s) => s.revenue > 0) ? (
                  <div className="mt-6 h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                        <defs>
                          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ec4899" stopOpacity={0.5} />
                            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
                        <YAxis tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => `R$ ${v}`} />
                        <Tooltip contentStyle={{ background: "#14141c", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} labelStyle={{ color: "#fff" }} formatter={(v, n) => (n === "revenue" ? [money(Number(v)), "Faturamento"] : [String(v), "Pedidos"])} />
                        <Area type="monotone" dataKey="revenue" stroke="#ec4899" strokeWidth={2} fill="url(#rev)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="mt-6 rounded-xl border border-dashed border-white/10 p-10 text-center text-sm text-white/45">Ainda não há vendas confirmadas neste período.</p>
                )}
              </Card>
              <Card>
                <h2 className="font-display font-semibold text-white">Produtos mais vendidos</h2>
                {data.top_bots.length ? (
                  <ol className="mt-5 space-y-4">
                    {data.top_bots.map((b, i) => {
                      const max = Math.max(...data.top_bots.map((x) => x.sales), 1);
                      return (
                        <li key={b.slug}>
                          <div className="flex justify-between text-sm"><span className="text-white">{i + 1}. {b.name}</span><span className="text-white/55">{b.sales} · {money(b.revenue)}</span></div>
                          <div className="mt-2 h-1.5 rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-pink to-violet" style={{ width: `${(b.sales / max) * 100}%` }} /></div>
                        </li>
                      );
                    })}
                  </ol>
                ) : <p className="mt-5 text-sm text-white/45">Sem vendas ainda.</p>}
              </Card>
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between"><h2 className="font-display font-semibold text-white">Pedidos recentes</h2><Link href="/admin/pedidos" className="text-sm text-blush">Ver todos</Link></div>
              {data.recent_orders.length ? (
                <Table head={["Pedido", "Cliente", "Bot", "Total", "Status", "Data"]}>
                  {data.recent_orders.map((o) => (
                    <tr key={o.id}>
                      <Td className="font-mono text-xs">{o.number}</Td>
                      <Td>{o.customer?.name || o.customer?.email}</Td>
                      <Td>{o.bot_name}</Td>
                      <Td>{money(o.total)}</Td>
                      <Td><StatusBadge status={o.status} label={o.status_label} /></Td>
                      <Td className="text-white/55">{date(o.created_at, true)}</Td>
                    </tr>
                  ))}
                </Table>
              ) : <p className="text-sm text-white/45"><Receipt className="mr-2 inline size-4" />Nenhum pedido ainda.</p>}
            </div>
          </div>
        )}
      </AsyncState>
    </>
  );
}
