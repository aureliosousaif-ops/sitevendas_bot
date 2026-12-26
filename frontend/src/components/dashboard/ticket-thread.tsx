"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MascotAvatar } from "@/components/brand/mascot";
import { StatusBadge } from "@/components/dashboard/ui";
import { SubmitButton, TextArea } from "@/components/forms/field";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Ticket } from "@/lib/types";

export function TicketThread({ ticket, replyPath, onUpdate, staffView = false }: { ticket: Ticket; replyPath: string; onUpdate: (t: Ticket) => void; staffView?: boolean }) {
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!msg.trim()) return;
    setSending(true);
    try {
      onUpdate(await api<Ticket>(replyPath, { method: "POST", body: { message: msg.trim() } }));
      setMsg("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-white">{ticket.subject}</h1>
        <StatusBadge status={ticket.status} label={ticket.status_label} />
      </div>
      {ticket.customer && <p className="-mt-4 mb-6 text-sm text-white/55">{ticket.customer.name} · {ticket.customer.email}</p>}
      <ol className="space-y-4">
        {ticket.messages?.map((m) => (
          <li key={m.id} className={cn("flex gap-3", m.is_staff !== staffView && "flex-row")}>
            {m.is_staff ? <MascotAvatar size={36} /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">{m.author_name.slice(0, 1).toUpperCase()}</span>}
            <div className={cn("min-w-0 flex-1 rounded-2xl rounded-tl-sm border px-4 py-3", m.is_staff ? "border-pink/25 bg-pink/[0.06]" : "border-white/10 bg-white/[0.03]")}>
              <p className="text-xs text-white/50"><strong className="text-white/80">{m.is_staff ? `${m.author_name} · Equipe Nickzinha` : m.author_name}</strong> · {date(m.created_at, true)}</p>
              <p className="mt-1.5 whitespace-pre-line text-sm text-white/85">{m.message}</p>
            </div>
          </li>
        ))}
      </ol>
      {ticket.status !== "closed" ? (
        <form onSubmit={send} className="mt-8 space-y-3">
          <TextArea label="Responder" value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} required />
          <SubmitButton loading={sending}>Enviar resposta</SubmitButton>
        </form>
      ) : (
        <p className="mt-8 text-sm text-white/50">Este chamado foi encerrado.</p>
      )}
    </div>
  );
}
