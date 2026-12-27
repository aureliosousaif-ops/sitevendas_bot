"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, CheckCircle2, Copy, CreditCard, ExternalLink, Loader2, Lock, MessageCircle, QrCode, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { MascotAvatar, MascotFrame, MascotLoader, MascotMessage } from "@/components/brand/mascot";
import { CheckoutSteps } from "@/components/store/checkout-steps";
import { FormError } from "@/components/forms/field";
import { api, ApiError } from "@/lib/api";
import { coins, date, money, periodLabel, whatsappLink } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import type { Order, Payment, SiteSettings } from "@/lib/types";

const PAYABLE = ["pending", "awaiting_payment"];

export function OrderPayment({ orderId }: { orderId: string }) {
  const { user, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [method, setMethod] = useState<"pix" | "checkout">("pix");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const o = await api<Order>(`orders/${orderId}/`);
      setOrder(o);
      setError(null);
      return o;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
      else setError((e as Error).message);
      return null;
    }
  }, [orderId]);

  useEffect(() => {
    if (authLoading || !user) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [authLoading, user, load]);

  // Polling enquanto há pagamento pendente: o status vem sempre do backend (webhook/sync com o MP).
  const pending = order?.payments.find((p) => p.status === "pending" || p.status === "in_process");
  const shouldPoll = Boolean(order && PAYABLE.includes(order.status) && pending);
  useEffect(() => {
    if (!shouldPoll) return;
    timer.current = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [shouldPoll, load]);

  async function pay() {
    setPaying(true);
    setPayError(null);
    try {
      const p = await api<Payment>(`orders/${orderId}/pay/`, { method: "POST", body: { method } });
      if (method === "checkout" && p.checkout_url) {
        window.location.assign(p.checkout_url);
        return;
      }
      await load();
    } catch (e) {
      setPayError((e as Error).message);
    } finally {
      setPaying(false);
    }
  }

  async function cancel() {
    if (!confirm("Cancelar este pedido?")) return;
    try {
      setOrder(await api<Order>(`orders/${orderId}/cancel/`, { method: "POST" }));
      toast.success("Pedido cancelado.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (authLoading) return <MascotLoader />;
  if (!user)
    return (
      <MascotMessage title="Entre na sua conta para ver este pedido." action={<Link href={`/entrar?next=/checkout/${orderId}`} className="text-sm font-semibold text-blush">Entrar</Link>} />
    );
  if (notFound) return <MascotMessage title="Não encontrei esse pedido na sua conta." action={<Link href="/painel/pedidos" className="text-sm font-semibold text-blush">Ver meus pedidos</Link>} />;
  if (error && !order) return <MascotMessage title="Não consegui carregar o pedido." action={<button onClick={() => load()} className="text-sm font-semibold text-blush">Tentar novamente</button>}>{error}</MascotMessage>;
  if (!order) return <MascotLoader label="Carregando seu pedido…" />;

  if (order.status === "paid") return order.billing_period === "support" ? <SupportThanks order={order} /> : <PaidState order={order} />;

  const closed = ["cancelled", "expired", "refunded", "partially_refunded"].includes(order.status);
  const pixPending = pending?.method === "pix" && pending.pix_qr_code ? pending : null;
  const rejected = order.payments[0]?.status === "rejected";

  return (
    <>
      <CheckoutSteps current={3} />
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:gap-8">
        <div className="min-w-0 space-y-5">
          {closed ? (
            <MascotMessage title={`Este pedido está ${order.status_label.toLowerCase()}.`} action={<Link href={`/bots/${order.bot_slug}`} className="text-sm font-semibold text-blush">Fazer um novo pedido</Link>}>
              Pedidos cancelados ou expirados não podem mais ser pagos.
            </MascotMessage>
          ) : pixPending ? (
            <PixBox payment={pixPending} onRefresh={load} />
          ) : (
            <section className="hud" aria-labelledby="pay-title">
              <div className="hud-in p-6 sm:p-8">
                <h2 id="pay-title" className="font-display text-xl font-semibold text-white">Como você quer pagar?</h2>
                {rejected && (
                  <p className="mt-4 border-l-2 border-amber-400 bg-amber-500/10 px-4 py-3 text-sm text-amber-100" role="alert">
                    O último pagamento não foi aprovado. Tente de novo ou escolha outro meio.
                  </p>
                )}
                <div className="mt-6 grid gap-3" role="radiogroup" aria-label="Meio de pagamento">
                  <MethodOption active={method === "pix"} onClick={() => setMethod("pix")} icon={QrCode} title="Pix" text="Aprovado em segundos, com QR Code ou copia e cola." tag="Mais rápido" />
                  <MethodOption active={method === "checkout"} onClick={() => setMethod("checkout")} icon={CreditCard} title="Cartão e outros" text="Você termina o pagamento no site do Mercado Pago." />
                </div>
                <div className="mt-6"><FormError message={payError} /></div>
                <button onClick={pay} disabled={paying} className="btn-neon mt-2 inline-flex h-14 w-full items-center justify-center gap-2 text-base font-semibold text-white disabled:opacity-60">
                  {paying && <Loader2 className="size-4 animate-spin" />}
                  {method === "pix" ? `Gerar Pix de ${money(order.total)}` : `Pagar ${money(order.total)} no Mercado Pago`}
                </button>
                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-white/45">
                  <Lock className="size-3.5" aria-hidden /> Pagamento processado pelo Mercado Pago. A loja não vê os dados do seu cartão.
                </p>
                <button onClick={cancel} className="mt-4 w-full py-2 text-xs text-white/40 underline-offset-4 hover:text-white/80 hover:underline">Cancelar pedido</button>
              </div>
            </section>
          )}
        </div>
        <OrderSummary order={order} />
      </div>
    </>
  );
}

function MethodOption({ active, onClick, icon: I, title, text, tag }: { active: boolean; onClick: () => void; icon: React.ComponentType<{ className?: string }>; title: string; text: string; tag?: string }) {
  return (
    <button type="button" role="radio" aria-checked={active} onClick={onClick} className={cn("hud hud-sm text-left transition", active && "hud-hot")}>
      <span className={cn("hud-in flex h-full items-start gap-4 p-5", active && "bg-gradient-to-br from-[#2a0f2a] to-[#0d0b12]")}>
        <span className={cn("flex size-11 shrink-0 items-center justify-center [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]", active ? "bg-pink text-white" : "bg-white/[0.06] text-white/60")}>
          <I className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold text-white">{title}</span>
            {tag && <span className="bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">{tag}</span>}
          </span>
          <span className="mt-1 block text-sm leading-snug text-white/55">{text}</span>
        </span>
        <span className={cn("mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2", active ? "border-pink" : "border-white/25")} aria-hidden>
          {active && <span className="size-2.5 rounded-full bg-pink" />}
        </span>
      </span>
    </button>
  );
}

const PIX_STEPS = ["Abra o app do seu banco e escolha pagar com Pix.", "Escaneie o QR Code ou cole o código.", "Pronto. Esta página muda sozinha quando o pagamento for aprovado."];

function PixBox({ payment, onRefresh }: { payment: Payment; onRefresh: () => Promise<unknown> }) {
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(payment.pix_qr_code);
    setCopied(true);
    toast.success("Código Pix copiado!");
    setTimeout(() => setCopied(false), 2500);
  }
  return (
    <section className="hud hud-hot" aria-labelledby="pix-title">
      <div className="hud-in p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="pix-title" className="flex items-center gap-3 font-display text-xl font-semibold text-white">
            <span className="relative flex size-3"><span className="absolute inline-flex size-full animate-ping rounded-full bg-pink opacity-75 motion-reduce:animate-none" /><span className="relative inline-flex size-3 rounded-full bg-pink" /></span>
            Aguardando seu Pix
          </h2>
          <p className="font-display text-2xl font-bold text-white">{money(payment.amount)}</p>
        </div>
        {payment.pix_expires_at && <p className="mt-1 text-sm text-white/50">O código vale até {date(payment.pix_expires_at, true)}.</p>}

        <div className="mt-7 grid grid-cols-1 items-start gap-8 sm:grid-cols-[auto_minmax(0,1fr)]">
          {payment.pix_qr_code_base64 && (
            <div className="reticle mx-auto">
              <div className="bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:image/png;base64,${payment.pix_qr_code_base64}`} alt="QR Code do Pix" className="size-48 sm:size-52" />
              </div>
            </div>
          )}
          <ol className="space-y-4">
            {PIX_STEPS.map((t, i) => (
              <li key={t} className="flex gap-3 text-sm text-white/75">
                <span className="font-display text-base font-bold text-pink">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-8">
          <p id="pix-code-label" className="mb-2 text-sm font-medium text-white/80">Pix copia e cola</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code aria-labelledby="pix-code-label" className="block min-w-0 flex-1 truncate border border-white/10 bg-ink px-4 py-3.5 font-mono text-xs text-white/70">
              {payment.pix_qr_code}
            </code>
            <button onClick={copy} className="btn-neon inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 px-6 text-sm font-semibold text-white sm:w-auto">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar código"}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.07] pt-5 text-sm">
          <button
            onClick={async () => { setRefreshing(true); await onRefresh(); setRefreshing(false); }}
            className="inline-flex h-11 items-center gap-2 font-semibold text-white hover:text-blush"
          >
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} /> Já paguei, verificar agora
          </button>
          {payment.pix_ticket_url && (
            <a href={payment.pix_ticket_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 text-blush hover:text-white">
              Abrir no Mercado Pago <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

function OrderSummary({ order }: { order: Order }) {
  return (
    <aside className="hud h-fit min-w-0 lg:sticky lg:top-28" aria-label="Resumo do pedido">
      <div className="hud-in p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <MascotAvatar size={44} />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-white">{order.bot_name}</p>
            <p className="text-sm text-white/55">{orderPlanLabel(order)}</p>
          </div>
        </div>
        <dl className="mt-6 space-y-3 border-t border-dashed border-white/15 pt-5 text-sm">
          <div className="flex justify-between"><dt className="text-white/55">Pedido</dt><dd className="font-mono text-white/80">{order.number}</dd></div>
          <div className="flex justify-between"><dt className="text-white/55">Subtotal</dt><dd className="text-white">{money(order.unit_price)}</dd></div>
          {Number(order.discount) > 0 && <div className="flex justify-between"><dt className="text-white/55">Desconto {order.coupon_code && `(${order.coupon_code})`}</dt><dd className="text-emerald-300">− {money(order.discount)}</dd></div>}
          {order.activation_whatsapp && <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-white/55">{order.billing_period === "coins" ? "Entregar no WhatsApp" : "Ativar no WhatsApp"}</dt><dd className="text-white">+{order.activation_whatsapp}</dd></div>}
        </dl>
        <div className="mt-5 flex items-end justify-between border-t border-dashed border-white/15 pt-5">
          <span className="text-sm font-semibold text-white">Total</span>
          <span className="font-display text-3xl font-bold text-white">{money(order.total)}</span>
        </div>
        <p className="mt-4 bg-white/[0.04] px-3 py-2 text-xs text-white/55">Status: <span className="font-semibold text-white/85">{order.status_label}</span></p>
      </div>
    </aside>
  );
}

/** "Plano Anual", "Por dia (20 dias)" ou "Apoie a Nickzinha". */
function orderPlanLabel(order: Order): string {
  if (order.billing_period === "daily") return `Por dia (${order.days ?? 0} dias)`;
  if (order.billing_period === "support") return order.plan_name;
  if (order.billing_period === "coins") return `${coins(order.coins ?? 0)} moedas`;
  const same = order.plan_name.toLowerCase() === periodLabel[order.billing_period].toLowerCase();
  return same ? `Plano ${order.plan_name}` : `Plano ${order.plan_name} (${periodLabel[order.billing_period]})`;
}

function SupportThanks({ order }: { order: Order }) {
  return (
    <>
      <CheckoutSteps current={4} />
      <div className="hud hud-hot mt-10 [--cut:28px]">
        <div className="hud-in grid items-center gap-8 bg-gradient-to-br from-[#2a0f2a] via-[#160d1f] to-[#0d0b12] p-8 sm:p-12 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
          <div>
            <CheckCircle2 className="size-12 text-emerald-300" />
            <h2 className="mt-5 text-3xl font-bold text-white sm:text-4xl">Obrigado pelo apoio!</h2>
            <p className="mt-3 max-w-lg text-white/75">
              Recebemos seus <strong>{money(order.total)}</strong>. Seu apoio ajuda a Nickzinha a continuar crescendo. 💜
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/" className="btn-cut inline-flex h-12 items-center justify-center bg-white px-7 font-display font-semibold text-ink hover:bg-blush">Voltar ao início</Link>
              <Link href="/painel/pedidos" className="btn-cut inline-flex h-12 items-center justify-center bg-white/10 px-7 font-display font-semibold text-white hover:bg-white/20">Meus pedidos</Link>
            </div>
          </div>
          <MascotFrame className="mx-auto w-full max-w-xs" sizes="30vw" />
        </div>
      </div>
    </>
  );
}

function PaidState({ order }: { order: Order }) {
  const reduce = useReducedMotion();
  const { user } = useAuth();
  const settings = useApi<SiteSettings>("site/settings/");
  const phone = settings.data?.support_whatsapp;
  const isCoins = order.billing_period === "coins";
  const wa = phone && !order.is_renewal
    ? whatsappLink(
        phone,
        [
          isCoins ? "Olá! Acabei de comprar moedas." : order.activation_whatsapp ? "Olá! Acabei de pagar o VIP." : "Olá! Acabei de pagar e quero ativar a Nickzinha no meu grupo.",
          `Pedido: ${order.number}`,
          `Produto: ${order.bot_name} — ${orderPlanLabel(order)}`,
          `Valor: ${money(order.total)}`,
          user ? `Nome: ${user.name}` : "",
          isCoins ? `Número para receber: +${order.activation_whatsapp}` : order.activation_whatsapp ? `Número para ativar o VIP: +${order.activation_whatsapp}` : "Link do grupo: ",
        ].filter(Boolean).join("\n"),
      )
    : null;
  return (
    <>
      <CheckoutSteps current={4} />
      <motion.div
        initial={{ opacity: 0, scale: reduce ? 1 : 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="hud hud-hot mt-10 [--cut:28px]"
      >
        <div className="hud-in grid items-center gap-8 bg-gradient-to-br from-[#2a0f2a] via-[#160d1f] to-[#0d0b12] p-8 sm:p-12 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
        <div>
          <CheckCircle2 className="size-12 text-emerald-300" />
          <h2 className="mt-5 text-3xl font-bold text-white sm:text-4xl">{order.is_renewal ? "Plano renovado!" : "Pagamento confirmado!"}</h2>
          <p className="mt-3 max-w-lg text-white/75">
            Seu pedido <strong>{order.number}</strong> do <strong>{order.bot_name}</strong> foi aprovado pelo Mercado Pago. {order.is_renewal
              ? "A nova validade já aparece na sua contratação. Não precisa fazer mais nada: o bot continua no mesmo grupo."
              : isCoins
              ? <>O dono vai entregar suas <strong>{coins(order.coins ?? 0)} moedas</strong> no número <strong>+{order.activation_whatsapp}</strong>. Se quiser, avise pelo WhatsApp.</>
              : order.activation_whatsapp
              ? <>O dono vai ativar o VIP no número <strong>+{order.activation_whatsapp}</strong>. Se quiser, confirme pelo WhatsApp.</>
              : "Agora mande o link de convite do seu grupo no WhatsApp do dono: ele coloca a Nickzinha no grupo e ativa o bot para você."}
          </p>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-cut mt-8 inline-flex min-h-14 w-full items-center justify-center gap-2.5 bg-[#25D366] px-7 py-3 text-center font-display text-base font-bold text-[#062b16] transition hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#062b16] sm:w-auto">
              <MessageCircle className="size-5" aria-hidden />
              {isCoins ? "Avisar no WhatsApp" : order.activation_whatsapp ? "Confirmar VIP no WhatsApp" : "Enviar link do grupo no WhatsApp"}
            </a>
          )}
          <div className={cn("flex flex-col gap-3 sm:flex-row", wa ? "mt-4" : "mt-8")}>
            {!isCoins && <Link href={order.subscription_id ? `/painel/bots/${order.subscription_id}` : "/painel/bots"} className="btn-cut inline-flex h-12 items-center justify-center bg-white px-7 font-display font-semibold text-ink hover:bg-blush">Ver minha contratação</Link>}
            <Link href="/painel/pedidos" className="btn-cut inline-flex h-12 items-center justify-center bg-white/10 px-7 font-display font-semibold text-white hover:bg-white/20">Meus pedidos</Link>
          </div>
        </div>
        <MascotFrame className="mx-auto w-full max-w-xs" sizes="30vw" />
        </div>
      </motion.div>
    </>
  );
}

