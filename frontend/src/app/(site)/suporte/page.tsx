import type { Metadata } from "next";
import Link from "next/link";
import { Headphones, Mail, MessageCircle } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { whatsappLink } from "@/lib/format";
import { MascotFrame } from "@/components/brand/mascot";
import { FaqList } from "@/components/site/faq-list";
import { Reveal } from "@/components/motion/reveal";
import type { SiteFAQ, SiteSettings } from "@/lib/types";

export const metadata: Metadata = { title: "Suporte", description: "Fale com a equipe Nickzinha Bot." };

export default async function SuportePage() {
  const [s, faqs] = await Promise.all([serverGet<SiteSettings>("site/settings/", 300), serverGet<SiteFAQ[]>("site/faqs/")]);
  const wa = s?.support_whatsapp ? whatsappLink(s.support_whatsapp, "Olá! Preciso de ajuda com a Nickzinha Bot.") : null;
  const channels = [
    { icon: Headphones, title: "Chamado pelo painel", text: "Acompanhe todas as respostas no seu painel do cliente.", href: "/painel/suporte", label: "Abrir chamado", internal: true },
    ...(wa ? [{ icon: MessageCircle, title: "WhatsApp", text: "Atendimento pelo nosso número oficial de suporte.", href: wa, label: "Chamar no WhatsApp", internal: false }] : []),
    ...(s?.support_email ? [{ icon: Mail, title: "E-mail", text: s.support_email, href: `mailto:${s.support_email}`, label: "Enviar e-mail", internal: false }] : []),
  ];
  return (
    <div className="relative pt-28 sm:pt-32">
      <div className="absolute inset-x-0 top-0 -z-10 h-[480px] bg-gradient-to-b from-violet/20 via-pink/5 to-transparent" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <Reveal>
            <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">Como a Nickzinha pode ajudar?</h1>
            <p className="mt-4 max-w-xl text-muted-foreground">Dúvidas sobre contratação, pagamento ou ativação? Escolha um canal abaixo.</p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {channels.map((c) => (
                <div key={c.title} className="glow-border flex flex-col rounded-2xl p-6">
                  <c.icon className="size-6 text-pink" />
                  <h2 className="mt-4 font-display font-semibold text-white">{c.title}</h2>
                  <p className="mt-1 flex-1 break-words text-sm text-white/60">{c.text}</p>
                  {c.internal ? (
                    <Link href={c.href} className="mt-5 text-sm font-semibold text-blush hover:text-white">{c.label}</Link>
                  ) : (
                    <a href={c.href} target="_blank" rel="noopener noreferrer" className="mt-5 text-sm font-semibold text-blush hover:text-white">{c.label}</a>
                  )}
                </div>
              ))}
            </div>
          </Reveal>
          <MascotFrame className="mx-auto w-full max-w-sm" sizes="(max-width: 1024px) 90vw, 35vw" />
        </div>
        {faqs && faqs.length > 0 && (
          <section className="mt-24">
            <h2 className="mb-8 text-3xl font-bold text-white">Perguntas frequentes</h2>
            <FaqList items={faqs} />
          </section>
        )}
      </div>
    </div>
  );
}
