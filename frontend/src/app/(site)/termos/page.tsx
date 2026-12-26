import type { Metadata } from "next";
import { serverGet } from "@/lib/server-api";
import type { SiteSettings } from "@/lib/types";

export const metadata: Metadata = { title: "Termos de uso" };

export default async function Page() {
  const s = await serverGet<SiteSettings>("site/settings/", 300);
  const nome = s?.legal_name || s?.business_name || "Nickzinha Bot";
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-32 sm:px-6">
      <h1 className="text-4xl font-bold text-white">Termos de uso</h1>
      <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        Modelo inicial: revise este texto com um profissional jurídico antes de publicar a loja.
      </p>
      <div className="prose-nb mt-8">
        <p>Este documento descreve as regras de uso da plataforma {nome}{s?.document ? ` (${s.document})` : ""}.</p>
        <p>Ao criar uma conta você declara que as informações fornecidas são verdadeiras. As contratações são liberadas após a confirmação do pagamento pelo Mercado Pago, e a ativação segue as instruções de cada bot.</p><p>O uso dos bots deve respeitar as políticas do WhatsApp e a legislação vigente, sendo proibido o envio de mensagens não solicitadas (spam).</p><p>Reembolsos são analisados conforme o Código de Defesa do Consumidor e podem ser solicitados pelo suporte.</p>
        {s?.support_email && <p>Contato: {s.support_email}</p>}
      </div>
    </div>
  );
}
