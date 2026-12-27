"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { MascotMessage } from "@/components/brand/mascot";
import { api, ApiError } from "@/lib/api";
import type { Order } from "@/lib/types";

// Destino do lembrete "vence em breve": cria (ou reaproveita) o pedido de renovação e abre o Pix.
export default function Renovar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<Order>(`account/subscriptions/${encodeURIComponent(id)}/renew/`, { method: "POST" })
      .then((order) => router.replace(`/checkout/${order.id}`))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Não foi possível preparar a renovação. Tente de novo."));
  }, [id, router]);

  return (
    <>
      <Link href={`/painel/bots/${encodeURIComponent(id)}`} className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Voltar à contratação</Link>
      <div role="status" aria-live="polite">
        {error ? (
          <MascotMessage title="Renovação indisponível" size="sm">{error}</MascotMessage>
        ) : (
          <MascotMessage title="Preparando sua renovação" size="sm">Só um instante, estou gerando o pedido com o mesmo plano.</MascotMessage>
        )}
      </div>
    </>
  );
}
