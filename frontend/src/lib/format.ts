import type { BillingPeriod } from "./types";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function money(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? brl.format(n) : "—";
}

export function date(v: string | null | undefined, withTime = false) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", withTime ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "medium" });
}

export const periodSuffix: Record<BillingPeriod, string> = {
  one_time: "pagamento único",
  monthly: "/mês",
  quarterly: "/trimestre",
  yearly: "/ano",
  daily: "/dia",
  support: "valor livre",
};

/** Mídia do Django vem como URL absoluta do backend ou caminho /media/...; normaliza para passar pelo rewrite. */
export function media(url: string | null | undefined) {
  if (!url) return null;
  const i = url.indexOf("/media/");
  return i >= 0 ? url.slice(i) : url;
}

export function whatsappLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export const periodLabel: Record<BillingPeriod, string> = {
  one_time: "Pagamento único",
  monthly: "Mensal",
  quarterly: "Trimestral",
  yearly: "Anual",
  daily: "Por dia",
  support: "Apoio",
};
