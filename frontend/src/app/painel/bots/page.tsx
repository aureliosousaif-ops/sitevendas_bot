"use client";

import Link from "next/link";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, StatusBadge } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date } from "@/lib/format";
import { botImage } from "@/components/brand/art-assets";
import type { Subscription } from "@/lib/types";

export default function MeusBots() {
  const { data, error, loading, reload } = useApi<Subscription[]>("account/subscriptions/");
  return (
    <>
      <PageHeader title="Meus bots" description="Bots contratados, status de ativação e instruções." />
      <AsyncState
        loading={loading}
        error={error}
        onRetry={reload}
        empty={data?.length === 0}
        emptyTitle="Você ainda não tem bots contratados."
        emptyText="Quando um pagamento for confirmado, seu bot aparece aqui com as instruções de ativação."
        emptyAction={<Link href="/bots" className="text-sm font-semibold text-blush">Conhecer os bots</Link>}
      >
        <div className="grid gap-5 md:grid-cols-2">
          {data?.map((s) => (
            <Link key={s.id} href={`/painel/bots/${s.id}`} className="glow-border group flex gap-4 rounded-2xl p-5">
              <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-violet/40 to-pink/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={botImage(s.bot) ?? "/mascot/nickzinha-face-v2.webp"} alt="" className="size-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display font-semibold text-white group-hover:text-blush">{s.bot.name}</p>
                  <StatusBadge status={s.status} label={s.status_label} />
                </div>
                <p className="mt-1 text-sm text-white/55">Plano {s.plan_name} · pedido {s.order_number}</p>
                <p className="mt-2 text-xs text-white/40">{s.expires_at ? `Válido até ${date(s.expires_at)}` : s.starts_at ? `Desde ${date(s.starts_at)}` : `Contratado em ${date(s.created_at)}`}</p>
              </div>
            </Link>
          ))}
        </div>
      </AsyncState>
    </>
  );
}
