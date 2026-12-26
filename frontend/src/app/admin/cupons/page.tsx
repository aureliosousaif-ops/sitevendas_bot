"use client";

import { PageHeader } from "@/components/dashboard/shell";
import { CrudManager, yesNo } from "@/components/admin/crud";
import { date, money } from "@/lib/format";

export default function Cupons() {
  return (
    <>
      <PageHeader title="Cupons" description="Descontos validados no servidor no momento do pedido." />
      <CrudManager endpoint="coupons" title="Cupons"
        fields={[
          { name: "code", label: "Código", required: true, hint: "Ex.: BEMVINDO10" },
          { name: "discount_type", label: "Tipo", type: "select", required: true, options: [{ value: "percent", label: "Percentual (%)" }, { value: "fixed", label: "Valor fixo (R$)" }] },
          { name: "value", label: "Valor do desconto", type: "decimal", required: true },
          { name: "min_order_value", label: "Pedido mínimo (R$)", type: "decimal" },
          { name: "max_uses", label: "Limite de usos", type: "number", hint: "Vazio = ilimitado" },
          { name: "valid_from", label: "Válido a partir de", type: "datetime" },
          { name: "valid_until", label: "Válido até", type: "datetime" },
          { name: "is_active", label: "Ativo", type: "checkbox", defaultValue: true },
        ]}
        columns={[
          { label: "Código", render: (c) => <span className="font-mono text-white">{String(c.code)}</span> },
          { label: "Desconto", render: (c) => (c.discount_type === "percent" ? `${Number(c.value)}%` : money(String(c.value))) },
          { label: "Usos", render: (c) => `${c.used_count}${c.max_uses ? ` / ${c.max_uses}` : ""}` },
          { label: "Validade", render: (c) => (c.valid_until ? date(String(c.valid_until)) : "Sem prazo") },
          { label: "Ativo", render: (c) => yesNo(c.is_active) },
        ]} />
    </>
  );
}
