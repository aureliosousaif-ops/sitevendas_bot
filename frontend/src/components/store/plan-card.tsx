import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { COINS_PER_PACK, coins, money, periodSuffix } from "@/lib/format";
import type { Plan } from "@/lib/types";

export function PlanCard({ plan, botSlug, botName }: { plan: Plan; botSlug: string; botName?: string }) {
  const hl = plan.is_highlighted;
  return (
    <div className={cn("hud h-full", hl && "hud-hot")}>
    <div className={cn("hud-in relative flex flex-col p-7", hl && "bg-gradient-to-b from-[#2a0f2a] to-[#0d0b12]")}>
      {hl && (
        <span className="mb-4 inline-flex w-fit items-center gap-1 bg-pink px-3 py-1 font-display text-xs font-semibold text-white [clip-path:polygon(6px_0,100%_0,100%_calc(100%-6px),calc(100%-6px)_100%,0_100%,0_6px)]">
          <Sparkles className="size-3" /> Mais escolhido
        </span>
      )}
      {botName && <p className="text-sm text-blush">{botName}</p>}
      <h3 className="mt-1 font-display text-xl font-semibold text-white">{plan.name}</h3>
      {plan.description && <p className="mt-2 text-sm text-muted-foreground">{plan.description}</p>}
      <p className="mt-6 flex items-baseline gap-1.5">
        {plan.billing_period === "support" && <span className="text-sm text-white/50">a partir de</span>}
        <span className="font-display text-4xl font-bold text-white">{money(plan.price)}</span>
        {plan.billing_period !== "support" && <span className="text-sm text-white/50">{periodSuffix[plan.billing_period]}</span>}
      </p>
      {plan.billing_period === "daily" && (
        <p className="mt-1 text-sm text-white/55">Mínimo de {plan.min_days} dias ({money(String(Number(plan.price) * plan.min_days))})</p>
      )}
      {plan.billing_period === "coins" && plan.min_days > 1 && (
        <p className="mt-1 text-sm text-white/55">Mínimo de {coins(plan.min_days * COINS_PER_PACK)} moedas</p>
      )}
      <ul className="mt-6 space-y-3">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm text-white/80">
            <Check className="mt-0.5 size-4 shrink-0 text-pink" aria-hidden /> {f}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-8">
        <Link
          href={`/checkout?plano=${plan.id}`}
          className={cn(
            "btn-cut inline-flex h-12 w-full items-center justify-center font-display text-sm font-semibold transition",
            hl ? "btn-neon text-white" : "bg-white/[0.07] text-white hover:bg-pink/20",
          )}
          aria-label={`${plan.billing_period === "support" ? "Apoiar" : plan.billing_period === "coins" ? "Comprar" : "Contratar"} ${botName ? botName + " — " : ""}${plan.name}`}
        >
          {plan.billing_period === "support" ? "Apoiar" : plan.billing_period === "daily" ? "Escolher os dias" : plan.billing_period === "coins" ? "Comprar moedas" : `Contratar${botSlug ? " agora" : ""}`}
        </Link>
      </div>
    </div>
    </div>
  );
}
