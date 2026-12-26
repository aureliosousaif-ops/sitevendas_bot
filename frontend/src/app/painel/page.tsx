"use client";

import Link from "next/link";
import { Bell, Bot, Receipt, Wallet } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Mascot } from "@/components/brand/mascot";
import { AsyncState, StatCard, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, money } from "@/lib/format";
import type { AccountOverview } from "@/lib/types";

export default function PainelHome() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<AccountOverview>("account/overview/");
  const first = user?.name?.split(" ")[0] || "por aqui";

  return (
    <>
      {/* Boas-vindas com a mascote */}
      <section className="hud hud-hot mb-8 [--cut:22px]">
        <div className="hud-in relative grid items-end bg-gradient-to-br from-[#2a0f2a] to-[#0d0b12] sm:grid-cols-[1fr_220px]">
          <div className="p-7 sm:p-9">
            <p className="text-sm text-blush">Painel do cliente</p>
            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Oi, {first}! Que bom te ver.</h1>
            <p className="mt-2 max-w-md text-sm text-white/70">Aqui você acompanha seus bots, pedidos, pagamentos e fala com o suporte.</p>
            <Link href="/bots" className="btn-neon mt-6 inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold text-white">Contratar um bot</Link>
          </div>
          <Mascot variant="bust" className="hidden w-full sm:block" sizes="220px" />
        </div>
      </section>

      <AsyncState loading={loading} error={error} onRetry={reload}>
        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Bots ativos" value={data.active_subscriptions} icon={Bot} />
              <StatCard label="Pedidos pendentes" value={data.pending_orders} icon={Receipt} />
              <StatCard label="Total investido" value={money(data.total_spent)} icon={Wallet} />
              <StatCard label="Notificações" value={data.unread_notifications} hint="não lidas" icon={Bell} />
            </div>

            <h2 className="mb-4 mt-10 font-display text-lg font-semibold text-white">Pedidos recentes</h2>
            {data.recent_orders.length === 0 ? (
              <AsyncState loading={false} error={null} empty emptyTitle="Você ainda não fez nenhum pedido." emptyText="Que tal conhecer os bots da loja?" emptyAction={<Link href="/bots" className="text-sm font-semibold text-blush">Ver bots</Link>}>{null}</AsyncState>
            ) : (
              <Table head={["Pedido", "Bot", "Total", "Status", "Data", ""]}>
                {data.recent_orders.map((o) => (
                  <tr key={o.id}>
                    <Td className="font-mono text-xs">{o.number}</Td>
                    <Td>{o.bot_name} <span className="text-white/45">· {o.plan_name}</span></Td>
                    <Td>{money(o.total)}</Td>
                    <Td><StatusBadge status={o.status} label={o.status_label} /></Td>
                    <Td className="text-white/55">{date(o.created_at)}</Td>
                    <Td><Link href={`/checkout/${o.id}`} className="text-blush hover:text-white">Abrir</Link></Td>
                  </tr>
                ))}
              </Table>
            )}
          </>
        )}
      </AsyncState>
    </>
  );
}
