"use client";

import Link from "next/link";
import { PageHeader } from "@/components/dashboard/shell";
import { CrudManager, yesNo } from "@/components/admin/crud";
import { date, money } from "@/lib/format";

export default function Clientes() {
  return (
    <>
      <PageHeader title="Clientes" description="Contas de clientes. Desative para bloquear o acesso." />
      <CrudManager endpoint="customers" title="Clientes" searchable canDelete={false}
        fields={[
          { name: "name", label: "Nome", required: true },
          { name: "email", label: "E-mail", type: "email", required: true },
          { name: "phone", label: "WhatsApp" },
          { name: "password", label: "Senha", type: "password", hint: "Obrigatória no cadastro; deixe vazio para manter." },
          { name: "is_active", label: "Conta ativa", type: "checkbox", defaultValue: true },
        ]}
        columns={[
          { label: "Cliente", render: (c) => <Link href={`/admin/clientes/${c.id}`} className="hover:text-blush"><p className="text-white">{String(c.name || "—")}</p><p className="text-xs text-white/45">{String(c.email)}</p></Link> },
          { label: "Pedidos", render: (c) => String(c.orders_count) },
          { label: "Total gasto", render: (c) => money(String(c.total_spent)) },
          { label: "Desde", render: (c) => date(String(c.date_joined)) },
          { label: "Ativo", render: (c) => yesNo(c.is_active) },
        ]} />
    </>
  );
}
