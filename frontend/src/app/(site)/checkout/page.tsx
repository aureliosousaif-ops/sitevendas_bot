"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgePercent, Lock, MessageCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { MascotLoader, MascotMessage } from "@/components/brand/mascot";
import { botImage } from "@/components/brand/art-assets";
import { CheckoutSteps } from "@/components/store/checkout-steps";
import { FormError, SubmitButton } from "@/components/forms/field";
import { api, ApiError } from "@/lib/api";
import { COINS_PER_PACK, coins, money, periodSuffix } from "@/lib/format";
import type { Order, Plan } from "@/lib/types";

type PlanWithBot = Plan & {
  bot: { id: number; name: string; slug: string; image: string | null; tagline: string; asks_activation_whatsapp?: boolean };
};

/** "12,50" ou "12.50" → 12.5 (0 se vazio ou inválido). */
function parseMoney(v: string): number {
  // Com vírgula, o ponto é separador de milhar (1.000,50); sem vírgula, o ponto é o decimal (12.50).
  const n = Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v) || 0;
  return Math.round(n * 100) / 100;
}

/** Formata enquanto digita: (63) 99999-9999. */
function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}
type CouponResult = { valid: boolean; discount: string; total: string; message: string };

function CheckoutStart() {
  const sp = useSearchParams();
  const planId = Number(sp.get("plano"));
  // key: trocar de plano sem sair da página recomeça o formulário (sem erro ou cupom do plano anterior).
  return <CheckoutForm key={planId} planId={planId} />;
}

function CheckoutForm({ planId }: { planId: number }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [plan, setPlan] = useState<PlanWithBot | null>(null);
  const [fetchError, setLoadError] = useState<string | null>(null);
  const loadError = !planId ? "Nenhum plano selecionado." : fetchError;
  const [coupon, setCoupon] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [days, setDays] = useState<number | null>(null); // plano por dia
  const [amount, setAmount] = useState("7,00"); // apoio de valor livre
  const [packs, setPacks] = useState<number | null>(null); // moedas: pacotes de 10 mil
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const [couponRes, setCouponRes] = useState<CouponResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!planId) return;
    api<PlanWithBot>(`catalog/plans/${planId}/`)
      .then((p) => {
        setPlan(p);
        if (p.billing_period === "daily") setDays(p.min_days);
        if (p.billing_period === "coins") setPacks(p.min_days);
        if (p.billing_period === "support") setAmount(Number(p.price).toFixed(2).replace(".", ","));
      })
      .catch((e) => setLoadError(e instanceof ApiError && e.status === 404 ? "Este plano não está mais disponível." : (e as Error).message));
  }, [planId]);

  const next = `/checkout?plano=${planId}`;

  async function applyCoupon() {
    if (!coupon.trim()) return;
    setChecking(true);
    try {
      const r = await api<CouponResult>("orders/validate-coupon/", { method: "POST", body: { plan_id: planId, coupon_code: coupon.trim(), ...(days ? { days } : {}), ...(packs ? { packs } : {}) } });
      setCouponRes(r);
      if (r.valid) toast.success(r.message || "Cupom aplicado!");
    } catch (e) {
      setCouponRes({ valid: false, discount: "0", total: plan?.price ?? "0", message: (e as Error).message });
    } finally {
      setChecking(false);
    }
  }

  async function createOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const asksWhatsapp = plan?.bot.asks_activation_whatsapp || plan?.billing_period === "coins";
    if (plan?.billing_period === "daily" && (!days || days < plan.min_days)) {
      setQtyError(`Escolha pelo menos ${plan.min_days} dias.`);
      return;
    }
    if (plan?.billing_period === "coins" && (!packs || packs < plan.min_days)) {
      setQtyError(`Escolha pelo menos ${coins(plan.min_days * COINS_PER_PACK)} moedas.`);
      return;
    }
    if (plan?.billing_period === "support" && parseMoney(amount) < Number(plan.price)) {
      setQtyError(`O valor mínimo é ${money(plan.price)}.`);
      return;
    }
    setQtyError(null);
    if (asksWhatsapp && whatsapp.replace(/\D/g, "").length < 10) {
      setWhatsappError("Informe o número com DDD, por exemplo (63) 99999-9999.");
      document.getElementById("activation-whatsapp")?.focus();
      return;
    }
    setWhatsappError(null);
    setSubmitting(true);
    try {
      const order = await api<Order>("orders/", {
        method: "POST",
        body: {
          plan_id: planId,
          coupon_code: couponRes?.valid ? coupon.trim() : "",
          ...(asksWhatsapp ? { activation_whatsapp: whatsapp } : {}),
          ...(plan?.billing_period === "daily" ? { days } : {}),
          ...(plan?.billing_period === "coins" ? { packs } : {}),
          ...(plan?.billing_period === "support" ? { amount: parseMoney(amount).toFixed(2) } : {}),
        },
      });
      router.push(`/checkout/${order.id}`);
    } catch (err) {
      const data = err instanceof ApiError ? (err.data as { activation_whatsapp?: string[]; days?: string[]; amount?: string[]; packs?: string[] } | null) : null;
      if (data?.activation_whatsapp?.[0]) setWhatsappError(data.activation_whatsapp[0]);
      else if (data?.days?.[0] || data?.amount?.[0] || data?.packs?.[0]) setQtyError((data.days ?? data.amount ?? data.packs)![0]);
      else setError((err as Error).message);
      setSubmitting(false);
    }
  }

  if (loadError)
    return <MascotMessage title={loadError} action={<Link href="/bots" className="text-sm font-semibold text-blush">Escolher um bot</Link>} />;
  if (!plan || authLoading) return <MascotLoader label="Preparando seu pedido…" />;

  const isDaily = plan.billing_period === "daily";
  const isSupport = plan.billing_period === "support";
  const isCoins = plan.billing_period === "coins";
  const asksWhatsapp = plan.bot.asks_activation_whatsapp || isCoins;
  const subtotal = isDaily ? String(Number(plan.price) * (days ?? 0)) : isCoins ? String(Number(plan.price) * (packs ?? 0)) : isSupport ? String(parseMoney(amount)) : plan.price;
  const discount = couponRes?.valid ? couponRes.discount : "0";
  const total = couponRes?.valid ? couponRes.total : subtotal;
  const img = botImage(plan.bot);

  return (
    <>
      <CheckoutSteps current={user ? 2 : 1} />
      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="min-w-0 space-y-6">
          {!user ? (
            <div className="glow-border rounded-3xl p-7">
              <h2 className="font-display text-lg font-semibold text-white">Entre para continuar</h2>
              <p className="mt-2 text-sm text-muted-foreground">Seu pedido fica vinculado à sua conta para você acompanhar o pagamento e a ativação.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link href={`/cadastro?next=${encodeURIComponent(next)}`} className="btn-neon inline-flex h-12 items-center justify-center rounded-xl px-6 text-sm font-semibold text-white">Criar conta</Link>
                <Link href={`/entrar?next=${encodeURIComponent(next)}`} className="inline-flex h-12 items-center justify-center rounded-xl border border-white/12 px-6 text-sm font-semibold text-white hover:bg-white/5">Já tenho conta</Link>
              </div>
            </div>
          ) : (
            <form onSubmit={createOrder} className="glow-border space-y-6 rounded-3xl p-7">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Confira seu pedido</h2>
                <p className="mt-1 text-sm text-muted-foreground">Comprando como <strong className="text-white">{user.email}</strong></p>
              </div>
              {isDaily && (
                <fieldset>
                  <legend className="mb-1.5 text-sm font-medium text-white/80">Quantos dias?</legend>
                  <div className="flex flex-wrap gap-2">
                    {[plan.min_days, 30, 60, 90].filter((d, i, a) => d >= plan.min_days && a.indexOf(d) === i).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => { setDays(d); setCouponRes(null); setQtyError(null); }}
                        aria-pressed={days === d}
                        className={`btn-cut h-11 px-4 font-display text-sm font-semibold ${days === d ? "bg-pink text-white" : "bg-white/[0.07] text-white hover:bg-white/[0.14]"}`}
                      >
                        {d} dias
                      </button>
                    ))}
                  </div>
                  <label htmlFor="days" className="mt-3 block text-xs text-white/55">Ou digite outro número de dias ({plan.min_days} a 365)</label>
                  <input
                    id="days"
                    type="number"
                    inputMode="numeric"
                    min={plan.min_days}
                    max={365}
                    value={days ?? ""}
                    onChange={(e) => { setDays(e.target.value ? Math.min(365, Math.max(0, Math.floor(Number(e.target.value)))) : null); setCouponRes(null); setQtyError(null); }}
                    aria-invalid={!!qtyError}
                    className="mt-1.5 h-12 w-40 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25 aria-invalid:border-red-400/70"
                  />
                  <p className={`mt-1.5 text-xs ${qtyError ? "text-red-300" : "text-white/50"}`} role={qtyError ? "alert" : undefined}>
                    {qtyError ?? `${money(plan.price)} por dia. O plano vale pelos dias escolhidos, contados a partir da aprovação.`}
                  </p>
                </fieldset>
              )}
              {isCoins && (
                <fieldset>
                  <legend className="mb-1.5 text-sm font-medium text-white/80">Quantas moedas?</legend>
                  <div className="flex flex-wrap gap-2">
                    {[plan.min_days, 5, 10, 50, 100].filter((n, i, a) => n >= plan.min_days && a.indexOf(n) === i).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => { setPacks(n); setCouponRes(null); setQtyError(null); }}
                        aria-pressed={packs === n}
                        className={`btn-cut h-11 px-4 font-display text-sm font-semibold ${packs === n ? "bg-pink text-white" : "bg-white/[0.07] text-white hover:bg-white/[0.14]"}`}
                      >
                        {coins(n * COINS_PER_PACK)}
                      </button>
                    ))}
                  </div>
                  <label htmlFor="packs" className="mt-3 block text-xs text-white/55">Ou digite quantos pacotes de 10 mil ({plan.min_days} a 1000)</label>
                  <input
                    id="packs"
                    type="number"
                    inputMode="numeric"
                    min={plan.min_days}
                    max={1000}
                    value={packs ?? ""}
                    onChange={(e) => { setPacks(e.target.value ? Math.min(1000, Math.max(0, Math.floor(Number(e.target.value)))) : null); setCouponRes(null); setQtyError(null); }}
                    aria-invalid={!!qtyError}
                    aria-describedby="packs-hint"
                    className="mt-1.5 h-12 w-40 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25 aria-invalid:border-red-400/70"
                  />
                  <p id="packs-hint" className={`mt-1.5 text-xs ${qtyError ? "text-red-300" : "text-white/50"}`} role={qtyError ? "alert" : undefined}>
                    {qtyError ?? `${coins((packs ?? 0) * COINS_PER_PACK)} moedas. ${money(plan.price)} a cada 10 mil.`}
                  </p>
                </fieldset>
              )}
              {isSupport && (
                <fieldset>
                  <legend className="mb-1.5 text-sm font-medium text-white/80">Quanto você quer apoiar?</legend>
                  <div className="flex flex-wrap gap-2">
                    {[Number(plan.price), 10, 20, 50].filter((v, i, a) => v >= Number(plan.price) && a.indexOf(v) === i).map((v) => {
                      const label = v.toFixed(2).replace(".", ",");
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() => { setAmount(label); setQtyError(null); }}
                          aria-pressed={parseMoney(amount) === v}
                          className={`btn-cut h-11 px-4 font-display text-sm font-semibold ${parseMoney(amount) === v ? "bg-pink text-white" : "bg-white/[0.07] text-white hover:bg-white/[0.14]"}`}
                        >
                          R$ {label}
                        </button>
                      );
                    })}
                  </div>
                  <label htmlFor="amount" className="mt-3 block text-xs text-white/55">Ou digite outro valor</label>
                  <div className="relative mt-1.5 w-44">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-white/50">R$</span>
                    <input
                      id="amount"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => { setAmount(e.target.value.replace(/[^\d,.]/g, "").slice(0, 9)); setQtyError(null); }}
                      aria-invalid={!!qtyError}
                      className="h-12 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-11 pr-4 text-sm text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25 aria-invalid:border-red-400/70"
                    />
                  </div>
                  <p className={`mt-1.5 text-xs ${qtyError ? "text-red-300" : "text-white/50"}`} role={qtyError ? "alert" : undefined}>
                    {qtyError ?? `Mínimo de ${money(plan.price)}. É só apoio: não ativa nem estende plano.`}
                  </p>
                </fieldset>
              )}
              {asksWhatsapp && (
                <div>
                  <label htmlFor="activation-whatsapp" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-white/80">
                    <MessageCircle className="size-4 text-pink" aria-hidden /> Seu número de WhatsApp
                  </label>
                  <input
                    id="activation-whatsapp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    required
                    value={whatsapp}
                    onChange={(e) => { setWhatsapp(maskPhone(e.target.value)); setWhatsappError(null); }}
                    aria-invalid={!!whatsappError}
                    aria-describedby="activation-whatsapp-hint"
                    className="h-12 w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25 aria-invalid:border-red-400/70"
                    placeholder="(63) 99999-9999"
                  />
                  <p id="activation-whatsapp-hint" className={`mt-1.5 text-xs ${whatsappError ? "text-red-300" : "text-white/50"}`} role={whatsappError ? "alert" : undefined}>
                    {whatsappError ?? (isCoins ? "As moedas são entregues neste número, no grupo do bot, depois que o pagamento for aprovado." : "O VIP é ativado neste número assim que o pagamento for aprovado.")}
                  </p>
                </div>
              )}
              {!isSupport && <div>
                <label htmlFor="coupon" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-white/80"><BadgePercent className="size-4 text-pink" /> Cupom de desconto</label>
                <div className="flex gap-2">
                  <input
                    id="coupon"
                    value={coupon}
                    onChange={(e) => { setCoupon(e.target.value.toUpperCase()); setCouponRes(null); }}
                    className="h-12 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 text-sm uppercase text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25"
                    placeholder="Opcional"
                    maxLength={40}
                  />
                  <button type="button" onClick={applyCoupon} disabled={checking || !coupon.trim()} className="h-12 rounded-xl border border-white/12 px-5 text-sm font-semibold text-white hover:bg-white/5 disabled:opacity-50">
                    {checking ? "Validando…" : "Aplicar"}
                  </button>
                </div>
                {couponRes && <p className={`mt-1.5 text-xs ${couponRes.valid ? "text-emerald-300" : "text-red-300"}`} role="status">{couponRes.message}</p>}
              </div>}
              <FormError message={error} />
              <SubmitButton loading={submitting} className="w-full">{isSupport ? `Apoiar com ${money(total)}` : isCoins ? `Comprar por ${money(total)}` : "Confirmar e ir para o pagamento"}</SubmitButton>
            </form>
          )}
          <p className="flex items-center gap-2 text-xs text-white/45"><Lock className="size-3.5" /> O valor é sempre calculado pelo nosso servidor. Pagamento processado pelo Mercado Pago.</p>
        </div>

        <aside className="glow-border h-fit rounded-3xl p-7 lg:sticky lg:top-28">
          <div className="flex gap-4">
            <div className="size-16 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-violet/40 to-pink/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img ?? "/mascot/nickzinha-face-v4.webp"} alt="" className="size-full object-cover" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-semibold text-white">{plan.bot.name}</p>
              <p className="text-sm text-white/60">{isDaily || isSupport || isCoins ? plan.name : `Plano ${plan.name}`}</p>
            </div>
          </div>
          <dl className="mt-6 space-y-3 border-t border-white/10 pt-6 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-white/60">{isSupport ? "Valor do apoio" : isDaily ? `${days ?? 0} dias × ${money(plan.price)}` : isCoins ? `${coins((packs ?? 0) * COINS_PER_PACK)} moedas` : "Valor do plano"}</dt>
              <dd className="text-white">{money(subtotal)} {!isDaily && !isSupport && !isCoins && <span className="text-white/45">{periodSuffix[plan.billing_period]}</span>}</dd>
            </div>
            {Number(discount) > 0 && <div className="flex justify-between"><dt className="text-white/60">Desconto</dt><dd className="text-emerald-300">− {money(discount)}</dd></div>}
            <div className="flex justify-between border-t border-white/10 pt-3 text-base"><dt className="font-semibold text-white">Total</dt><dd className="font-display text-xl font-bold text-white">{money(total)}</dd></div>
          </dl>
          <p className="mt-6 flex items-start gap-2 text-xs text-white/50"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-pink" /> {isSupport ? "Obrigado por apoiar a Nickzinha! O pagamento é processado pelo Mercado Pago." : isCoins ? "As moedas são entregues pelo dono depois da confirmação do pagamento pelo Mercado Pago." : "A contratação só é liberada após a confirmação do pagamento pelo Mercado Pago."}</p>
        </aside>
      </div>
    </>
  );
}

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 sm:pt-32">
      <h1 className="text-3xl font-bold text-white sm:text-4xl">Finalizar contratação</h1>
      <Suspense fallback={<MascotLoader />}>
        <CheckoutStart />
      </Suspense>
    </div>
  );
}
