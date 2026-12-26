"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Card, StatusBadge, Table, Td } from "@/components/dashboard/ui";
import { MascotMessage } from "@/components/brand/mascot";
import { Field, FormError, SubmitButton, TextArea } from "@/components/forms/field";
import { useApi } from "@/lib/use-api";
import { api, ApiError } from "@/lib/api";
import { date, whatsappLink } from "@/lib/format";
import type { Paginated, SiteSettings, Ticket } from "@/lib/types";

function NewTicket({ onCreated }: { onCreated: (t: Ticket) => void }) {
  const sp = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setLoading(true); setError(null); setFields({});
    try {
      const t = await api<Ticket>("account/tickets/", { method: "POST", body: { subject: fd.get("subject"), message: fd.get("message") } });
      form.reset();
      onCreated(t);
    } catch (err) {
      if (err instanceof ApiError) { setFields(err.fieldErrors); setError(Object.keys(err.fieldErrors).length ? null : err.message); }
    } finally { setLoading(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <Field label="Assunto" name="subject" required maxLength={150} defaultValue={sp.get("assunto") ?? ""} error={fields.subject} />
      <TextArea label="Como podemos ajudar?" name="message" required rows={5} error={fields.message} />
      <SubmitButton loading={loading}>Abrir chamado</SubmitButton>
    </form>
  );
}

export default function Suporte() {
  const router = useRouter();
  const tickets = useApi<Paginated<Ticket> | Ticket[]>("account/tickets/");
  const settings = useApi<SiteSettings>("site/settings/");
  const list = Array.isArray(tickets.data) ? tickets.data : tickets.data?.results ?? [];
  const wa = settings.data?.support_whatsapp ? whatsappLink(settings.data.support_whatsapp, "Olá! Preciso de ajuda com a Nickzinha Bot.") : null;

  return (
    <>
      <PageHeader title="Suporte" description="Abra um chamado e acompanhe as respostas da equipe." />
      <MascotMessage title="Oi! Eu sou a Nickzinha." size="sm" action={wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-blush hover:text-white"><MessageCircle className="size-4" /> Falar no WhatsApp</a> : undefined}>
        Conte o que aconteceu com o máximo de detalhes (pedido, bot, prints). Nossa equipe responde por aqui.
      </MascotMessage>
      <div className="mt-6 grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <h2 className="mb-4 font-display font-semibold text-white">Novo chamado</h2>
          <Suspense><NewTicket onCreated={(t) => router.push(`/painel/suporte/${t.id}`)} /></Suspense>
        </Card>
        <div>
          <h2 className="mb-4 font-display font-semibold text-white">Meus chamados</h2>
          <AsyncState loading={tickets.loading} error={tickets.error} onRetry={tickets.reload} empty={list.length === 0} emptyTitle="Nenhum chamado aberto." emptyText="Quando precisar, é só abrir um ao lado.">
            <Table head={["Assunto", "Status", "Atualizado"]} className="[&_table]:min-w-0">
              {list.map((t) => (
                <tr key={t.id}>
                  <Td><Link href={`/painel/suporte/${t.id}`} className="text-white hover:text-blush">{t.subject}</Link></Td>
                  <Td><StatusBadge status={t.status} label={t.status_label} /></Td>
                  <Td className="text-white/55">{date(t.updated_at, true)}</Td>
                </tr>
              ))}
            </Table>
          </AsyncState>
        </div>
      </div>
    </>
  );
}
