"use client";

import { useState } from "react";
import { PageHeader } from "@/components/dashboard/shell";
import { CrudManager, yesNo } from "@/components/admin/crud";
import { cn } from "@/lib/utils";

export default function Conteudo() {
  const [tab, setTab] = useState<"faq" | "dep">("faq");
  return (
    <>
      <PageHeader title="Conteúdo do site" description="Perguntas frequentes e depoimentos. Publique apenas depoimentos reais e autorizados." />
      <div className="mb-6 flex gap-1 border-b border-white/10" role="tablist">
        {([["faq", "Perguntas frequentes"], ["dep", "Depoimentos"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("-mb-px border-b-2 px-4 py-3 text-sm", tab === k ? "border-pink text-white" : "border-transparent text-white/55 hover:text-white")}>{l}</button>
        ))}
      </div>
      {tab === "faq" ? (
        <CrudManager key="faq" endpoint="faqs" title="Perguntas"
          fields={[
            { name: "question", label: "Pergunta", required: true, full: true },
            { name: "answer", label: "Resposta", type: "textarea", required: true },
            { name: "category", label: "Categoria", hint: "Ex.: Pagamento, Ativação" },
            { name: "order", label: "Ordem", type: "number", defaultValue: 0 },
            { name: "is_active", label: "Publicada", type: "checkbox", defaultValue: true },
          ]}
          columns={[
            { label: "Pergunta", render: (f) => <span className="text-white">{String(f.question)}</span> },
            { label: "Categoria", render: (f) => String(f.category || "—") },
            { label: "Publicada", render: (f) => yesNo(f.is_active) },
          ]} />
      ) : (
        <CrudManager key="dep" endpoint="testimonials" title="Depoimentos"
          fields={[
            { name: "name", label: "Nome do cliente", required: true },
            { name: "role", label: "Cargo / empresa" },
            { name: "content", label: "Depoimento", type: "textarea", required: true },
            { name: "rating", label: "Nota (1 a 5)", type: "number", defaultValue: 5 },
            { name: "order", label: "Ordem", type: "number", defaultValue: 0 },
            { name: "is_published", label: "Publicado", type: "checkbox" },
          ]}
          columns={[
            { label: "Cliente", render: (t) => <span className="text-white">{String(t.name)}</span> },
            { label: "Nota", render: (t) => `${t.rating}/5` },
            { label: "Publicado", render: (t) => yesNo(t.is_published) },
          ]} />
      )}
    </>
  );
}
