import type { Metadata } from "next";
import { serverGet } from "@/lib/server-api";
import type { SiteSettings } from "@/lib/types";

export const metadata: Metadata = { title: "Política de privacidade" };

export default async function Page() {
  const s = await serverGet<SiteSettings>("site/settings/", 300);
  const nome = s?.legal_name || s?.business_name || "Nickzinha Bot";
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-32 sm:px-6">
      <h1 className="text-4xl font-bold text-white">Política de privacidade</h1>
      <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        Modelo inicial: revise este texto com um profissional jurídico antes de publicar a loja.
      </p>
      <div className="prose-nb mt-8">
        <p>Este documento descreve as regras de uso da plataforma {nome}{s?.document ? ` (${s.document})` : ""}.</p>
        <p>Coletamos nome, e-mail, telefone e dados de pedidos para prestar o serviço, processar pagamentos e oferecer suporte. Dados de pagamento são tratados pelo Mercado Pago e não ficam armazenados em nossos servidores.</p><p>Usamos cookies essenciais para manter sua sessão segura. Você pode solicitar acesso, correção ou exclusão dos seus dados pelo suporte, nos termos da LGPD.</p>
        {s?.support_email && <p>Contato: {s.support_email}</p>}
      </div>
    </div>
  );
}
