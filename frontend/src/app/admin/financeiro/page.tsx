"use client";

import { useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Card, Pager, StatusBadge, Table, Td, btnGhost } from "@/components/dashboard/ui";
import { Modal } from "@/components/admin/crud";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { useApi } from "@/lib/use-api";
import { api, qs } from "@/lib/api";
import { date, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Paginated, Payment } from "@/lib/types";

type AdminPayment = Payment & { order_id: string; order_number: string; bot_name: string; customer: { name: string; email: string }; provider_payment_id: string; refunded_amount: string; is_duplicate: boolean };
type Refund = { id: number; payment_id: number; order_number: string; amount: string; status: string; provider_refund_id: string; created_by: string | null; created_at: string };
type Hook = { id: number; request_id: string; topic: string; action: string; data_id: string; status: string; error: string; created_at: string; processed_at: string | null };

const TABS = [["pagamentos", "Pagamentos"], ["reembolsos", "Reembolsos"], ["relatorios", "Relatórios"], ["webhooks", "Webhooks"]] as const;

export default function Financeiro() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("pagamentos");
  return (
    <>
      <PageHeader title="Financeiro" description="Transações confirmadas diretamente com o Mercado Pago." />
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-white/10" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("-mb-px shrink-0 border-b-2 px-4 py-3 text-sm", tab === k ? "border-pink text-white" : "border-transparent text-white/55 hover:text-white")}>{l}</button>
        ))}
      </div>
      {tab === "pagamentos" && <Payments />}
      {tab === "reembolsos" && <Refunds />}
      {tab === "relatorios" && <Reports />}
      {tab === "webhooks" && <Webhooks />}
    </>
  );
}

function Payments() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [refunding, setRefunding] = useState<AdminPayment | null>(null);
  const { data, error, loading, reload } = useApi<Paginated<AdminPayment>>(`admin/payments/${qs({ page, status, method })}`);
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white">
          <option value="">Todos os status</option><option value="approved">Aprovado</option><option value="pending">Pendente</option><option value="in_process">Em análise</option><option value="rejected">Recusado</option><option value="refunded">Reembolsado</option><option value="cancelled">Cancelado</option><option value="charged_back">Contestado</option>
        </select>
        <select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} aria-label="Meio" className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white">
          <option value="">Todos os meios</option><option value="pix">Pix</option><option value="checkout">Checkout Mercado Pago</option>
        </select>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum pagamento registrado.">
        <Table head={["Pedido", "Cliente", "Meio", "Valor", "Status", "ID Mercado Pago", "Data", ""]}>
          {data?.results.map((p) => (
            <tr key={p.id}>
              <Td className="font-mono text-xs">{p.order_number}{p.is_duplicate && <span className="ml-2 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-200">DUPLICADO</span>}</Td>
              <Td><p className="text-white">{p.customer?.name}</p><p className="text-xs text-white/45">{p.customer?.email}</p></Td>
              <Td>{p.method}</Td>
              <Td>{money(p.amount)}{Number(p.refunded_amount) > 0 && <p className="text-xs text-white/45">reemb. {money(p.refunded_amount)}</p>}</Td>
              <Td><StatusBadge status={p.status} label={p.status_label} /></Td>
              <Td className="font-mono text-xs text-white/55">{p.provider_payment_id || "—"}</Td>
              <Td className="text-white/55">{date(p.approved_at ?? p.created_at, true)}</Td>
              <Td>{p.status === "approved" && Number(p.refunded_amount) < Number(p.amount) && <button onClick={() => setRefunding(p)} className="inline-flex items-center gap-1 text-blush hover:text-white"><RotateCcw className="size-3.5" /> Reembolsar</button>}</Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
      {refunding && <RefundModal payment={refunding} onClose={() => setRefunding(null)} onDone={() => { setRefunding(null); void reload(); }} />}
    </>
  );
}

function RefundModal({ payment, onClose, onDone }: { payment: AdminPayment; onClose: () => void; onDone: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = Number(payment.amount) - Number(payment.refunded_amount || 0);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = String(new FormData(e.currentTarget).get("amount") ?? "").trim();
    if (!confirm(`Confirmar reembolso de ${amount ? money(amount) : money(available)} no Mercado Pago? Essa ação não pode ser desfeita.`)) return;
    setLoading(true); setError(null);
    try {
      await api(`admin/payments/${payment.id}/refund/`, { method: "POST", body: amount ? { amount } : {} });
      toast.success("Reembolso solicitado ao Mercado Pago.");
      onDone();
    } catch (err) { setError((err as Error).message); } finally { setLoading(false); }
  }
  return (
    <Modal title={`Reembolsar pedido ${payment.order_number}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-white/65">Disponível para reembolso: <strong className="text-white">{money(available)}</strong>. Deixe o valor vazio para reembolso total.</p>
        <FormError message={error} />
        <Field label="Valor (R$) — opcional" name="amount" type="number" step="0.01" min="0.01" max={available} />
        <SubmitButton loading={loading}>Solicitar reembolso</SubmitButton>
      </form>
    </Modal>
  );
}

function Refunds() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Refund>>(`admin/refunds/?page=${page}`);
  return (
    <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum reembolso realizado.">
      <Table head={["Pedido", "Valor", "Status", "ID no Mercado Pago", "Por", "Data"]}>
        {data?.results.map((r) => (
          <tr key={r.id}><Td className="font-mono text-xs">{r.order_number}</Td><Td>{money(r.amount)}</Td><Td><StatusBadge status={r.status} label={r.status} /></Td><Td className="font-mono text-xs">{r.provider_refund_id || "—"}</Td><Td>{r.created_by ?? "—"}</Td><Td className="text-white/55">{date(r.created_at, true)}</Td></tr>
        ))}
      </Table>
      {data && <Pager page={page} count={data.count} onPage={setPage} />}
    </AsyncState>
  );
}

function Reports() {
  const [start, setStart] = useState(() => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const [end, setEnd] = useState(() => new Date().toISOString().slice(0, 10));
  return (
    <Card className="max-w-xl">
      <h2 className="font-display font-semibold text-white">Exportar CSV</h2>
      <p className="mt-1 text-sm text-white/55">Arquivos compatíveis com Excel e Planilhas Google.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="De" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        <Field label="Até" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={`/api/admin/reports/sales.csv${qs({ start, end })}`} className={btnGhost}><Download className="size-4" /> Vendas</a>
        <a href={`/api/admin/reports/payments.csv${qs({ start, end })}`} className={btnGhost}><Download className="size-4" /> Pagamentos</a>
      </div>
    </Card>
  );
}

function Webhooks() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<Hook>>(`admin/webhook-events/?page=${page}`);
  return (
    <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum webhook recebido ainda." emptyText="Configure a URL de notificação no Mercado Pago (veja Configurações).">
      <Table head={["Recebido", "Tópico", "ID", "Status", "Erro"]}>
        {data?.results.map((h) => (
          <tr key={h.id}><Td className="whitespace-nowrap text-white/55">{date(h.created_at, true)}</Td><Td>{h.topic}{h.action && <span className="text-white/45"> · {h.action}</span>}</Td><Td className="font-mono text-xs">{h.data_id}</Td><Td><StatusBadge status={h.status === "processed" ? "approved" : h.status === "error" ? "rejected" : "pending"} label={h.status} /></Td><Td className="max-w-xs truncate text-xs text-red-200">{h.error}</Td></tr>
        ))}
      </Table>
      {data && <Pager page={page} count={data.count} onPage={setPage} />}
    </AsyncState>
  );
}
