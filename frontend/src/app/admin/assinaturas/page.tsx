"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { CrudManager } from "@/components/admin/crud";
import { StatusBadge } from "@/components/dashboard/ui";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUSES = [
  { value: "pending_activation", label: "Aguardando ativação" },
  { value: "active", label: "Ativa" },
  { value: "suspended", label: "Suspensa" },
  { value: "cancelled", label: "Cancelada" },
  { value: "expired", label: "Expirada" },
];

export default function AdminAssinaturas() {
  const [status, setStatus] = useState("");
  return (
    <>
      <PageHeader title="Assinaturas" description="Atualize o status da ativação e deixe recados que o cliente vê no painel." />
      <div className="mb-4 flex flex-wrap gap-2">
        {[{ value: "", label: "Todas" }, ...STATUSES].map((s) => (
          <button key={s.value} onClick={() => setStatus(s.value)} aria-pressed={status === s.value} className={cn("h-9 rounded-full border px-4 text-sm", status === s.value ? "border-pink/60 bg-pink/15 text-white" : "border-white/10 text-white/60 hover:text-white")}>{s.label}</button>
        ))}
      </div>
      <CrudManager key={status} endpoint="subscriptions" title="Assinaturas" canCreate={false} canDelete={false} extraQuery={status ? { status } : {}}
        fields={[
          { name: "status", label: "Status", type: "select", options: STATUSES, required: true },
          { name: "starts_at", label: "Início", type: "datetime" },
          { name: "expires_at", label: "Validade", type: "datetime" },
          { name: "activation_notes", label: "Recado para o cliente", type: "textarea", hint: "Aparece no painel do cliente. Não coloque senhas ou tokens aqui." },
        ]}
        columns={[
          { label: "Cliente", render: (s) => { const c = s.customer as { name: string; email: string }; return <><p className="text-white">{c?.name}</p><p className="text-xs text-white/45">{c?.email}</p></>; } },
          { label: "Bot", render: (s) => `${(s.bot as { name: string }).name} · ${s.plan_name}` },
          { label: "Pedido", render: (s) => <span className="font-mono text-xs">{String(s.order_number)}</span> },
          { label: "Status", render: (s) => <StatusBadge status={String(s.status)} label={String(s.status_label)} /> },
          { label: "Validade", render: (s) => date(s.expires_at as string | null) },
        ]} />
    </>
  );
}
