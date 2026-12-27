"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { Modal } from "@/components/admin/crud";
import { useApi } from "@/lib/use-api";
import { qs } from "@/lib/api";
import { coins, date, money } from "@/lib/format";
import type { Order, Paginated } from "@/lib/types";

const STATUS = [["", "Todos"], ["pending", "Pendente"], ["awaiting_payment", "Aguardando pagamento"], ["paid", "Pago"], ["cancelled", "Cancelado"], ["expired", "Expirado"], ["refunded", "Reembolsado"], ["partially_refunded", "Reembolso parcial"]];

export default function AdminPedidos() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Order | null>(null);
  const { data, error, loading, reload } = useApi<Paginated<Order>>(`admin/orders/${qs({ page, status, search })}`);
  return (
    <>
      <PageHeader title="Pedidos" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative sm:w-80">
          <span className="sr-only">Buscar</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Número, cliente ou bot…" className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-sm text-white focus:border-pink/60 focus:outline-none" />
        </label>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white">
          {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum pedido encontrado.">
        <Table head={["Pedido", "Cliente", "Bot / plano", "Total", "Status", "Criado", ""]}>
          {data?.results.map((o) => (
            <tr key={o.id}>
              <Td className="font-mono text-xs">{o.number}</Td>
              <Td><p className="text-white">{o.customer?.name}</p><p className="text-xs text-white/45">{o.customer?.email}</p></Td>
              <Td>{o.bot_name} <span className="text-white/45">· {o.plan_name}</span></Td>
              <Td>{money(o.total)}</Td>
              <Td><StatusBadge status={o.status} label={o.status_label} /></Td>
              <Td className="text-white/55">{date(o.created_at, true)}</Td>
              <Td><button onClick={() => setOpen(o)} className="text-blush hover:text-white">Detalhes</button></Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
      {open && (
        <Modal title={`Pedido ${open.number}`} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-white/45">Cliente</dt><dd className="text-white">{open.customer?.name} · {open.customer?.email}</dd></div>
            <div><dt className="text-white/45">Status</dt><dd><StatusBadge status={open.status} label={open.status_label} /></dd></div>
            <div><dt className="text-white/45">Bot / plano</dt><dd className="text-white">{open.bot_name} · {open.plan_name}</dd></div>
            {open.coins != null && (
              <div><dt className="text-white/45">Moedas para entregar</dt><dd className="font-semibold text-white">{coins(open.coins)}</dd></div>
            )}
            {open.activation_whatsapp && (
              <div>
                <dt className="text-white/45">{open.coins != null ? "WhatsApp para entregar" : "WhatsApp para ativar"}</dt>
                <dd>
                  <a href={`https://wa.me/${open.activation_whatsapp}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-blush hover:text-white">
                    +{open.activation_whatsapp}
                  </a>
                </dd>
              </div>
            )}
            <div><dt className="text-white/45">Valores</dt><dd className="text-white">{money(open.unit_price)} − {money(open.discount)} = <strong>{money(open.total)}</strong>{open.coupon_code && ` (${open.coupon_code})`}</dd></div>
            <div><dt className="text-white/45">Criado</dt><dd className="text-white">{date(open.created_at, true)}</dd></div>
            <div><dt className="text-white/45">Pago em</dt><dd className="text-white">{date(open.paid_at, true)}</dd></div>
          </dl>
          <h3 className="mb-3 mt-6 font-display text-sm font-semibold text-white">Pagamentos</h3>
          {open.payments.length ? (
            <ul className="space-y-2 text-sm">
              {open.payments.map((p) => <li key={p.id} className="flex justify-between rounded-xl border border-white/10 px-4 py-3"><span>{p.method} · {money(p.amount)} · {date(p.created_at, true)}</span><StatusBadge status={p.status} label={p.status_label} /></li>)}
            </ul>
          ) : <p className="text-sm text-white/45">Nenhuma tentativa de pagamento.</p>}
        </Modal>
      )}
    </>
  );
}
