"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft, BookOpen, ExternalLink, Headphones, RefreshCw } from "lucide-react";
import { MascotMessage } from "@/components/brand/mascot";
import { AsyncState, Card, StatusBadge, btnGhost, btnPrimary } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { date, periodSuffix } from "@/lib/format";
import type { Subscription } from "@/lib/types";

const STATUS_MSG: Record<string, string> = {
  pending_activation: "Pagamento confirmado! Nossa equipe está preparando a ativação. Siga as instruções abaixo e acompanhe por aqui.",
  active: "Seu bot está ativo. Qualquer dúvida, é só chamar o suporte.",
  suspended: "Esta contratação está suspensa. Fale com o suporte para entender o motivo.",
  cancelled: "Esta contratação foi cancelada.",
  expired: "O período desta contratação terminou. Renove com Pix para voltar a usar.",
};

export default function BotContratado({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, error, loading, reload } = useApi<Subscription>(`account/subscriptions/${encodeURIComponent(id)}/`);
  return (
    <>
      <Link href="/painel/bots" className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Meus bots</Link>
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {s && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{s.bot.name}</h1>
              <StatusBadge status={s.status} label={s.status_label} />
            </div>
            <MascotMessage title={s.status_label} size="sm">{STATUS_MSG[s.status]}</MascotMessage>

            <div className="grid gap-4 sm:grid-cols-3">
              <Card><p className="text-xs text-white/45">Plano</p><p className="mt-1 text-white">{s.plan_name} <span className="text-white/45">{periodSuffix[s.billing_period]}</span></p></Card>
              <Card><p className="text-xs text-white/45">Início</p><p className="mt-1 text-white">{date(s.starts_at)}</p></Card>
              <Card><p className="text-xs text-white/45">Validade</p><p className="mt-1 text-white">{s.billing_period === "one_time" ? "Sem vencimento" : date(s.expires_at)}</p></Card>
            </div>

            {s.activation_notes && (
              <Card><h2 className="font-display font-semibold text-white">Recado da equipe</h2><p className="mt-3 whitespace-pre-line text-sm text-white/75">{s.activation_notes}</p></Card>
            )}
            {s.bot.activation_instructions && (
              <Card><h2 className="font-display font-semibold text-white">Instruções de ativação</h2><p className="mt-3 whitespace-pre-line text-sm text-white/75">{s.bot.activation_instructions}</p></Card>
            )}
            {s.bot.requirements && (
              <Card><h2 className="font-display font-semibold text-white">Requisitos</h2><p className="mt-3 whitespace-pre-line text-sm text-white/75">{s.bot.requirements}</p></Card>
            )}
            <div className="flex flex-wrap gap-3">
              {s.can_renew && <Link href={`/painel/renovar/${s.id}`} className={btnPrimary}><RefreshCw className="size-4" /> Renovar com Pix</Link>}
              {s.bot.documentation_url && <a href={s.bot.documentation_url} target="_blank" rel="noopener noreferrer" className={btnGhost}><BookOpen className="size-4" /> Documentação <ExternalLink className="size-3.5" /></a>}
              <Link href={`/painel/suporte?assunto=${encodeURIComponent(`Ativação ${s.bot.name} (${s.order_number})`)}`} className={btnGhost}><Headphones className="size-4" /> Pedir ajuda</Link>
            </div>
          </div>
        )}
      </AsyncState>
    </>
  );
}
