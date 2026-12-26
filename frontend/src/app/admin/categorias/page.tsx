"use client";

import { PageHeader } from "@/components/dashboard/shell";
import { CrudManager, yesNo } from "@/components/admin/crud";

export default function Categorias() {
  return (
    <>
      <PageHeader title="Categorias" description="Organizam o catálogo e os filtros da loja." />
      <CrudManager endpoint="categories" title="Categorias"
        fields={[
          { name: "name", label: "Nome", required: true },
          { name: "slug", label: "Slug", hint: "Vazio = automático" },
          { name: "description", label: "Descrição", type: "textarea" },
          { name: "order", label: "Ordem", type: "number", defaultValue: 0 },
          { name: "is_active", label: "Ativa", type: "checkbox", defaultValue: true },
        ]}
        columns={[
          { label: "Nome", render: (c) => <span className="text-white">{String(c.name)}</span> },
          { label: "Slug", render: (c) => <span className="font-mono text-xs text-white/55">{String(c.slug)}</span> },
          { label: "Ordem", render: (c) => String(c.order) },
          { label: "Ativa", render: (c) => yesNo(c.is_active) },
        ]} />
    </>
  );
}
