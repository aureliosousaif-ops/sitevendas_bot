import Link from "next/link";
import { Mail, MessageCircle, AtSign } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { whatsappLink } from "@/lib/format";
import type { SiteSettings } from "@/lib/types";

export function SiteFooter({ settings }: { settings: SiteSettings | null }) {
  const wa = settings?.support_whatsapp ? whatsappLink(settings.support_whatsapp) : null;
  const year = new Date().getFullYear();
  return (
    <footer className="relative border-t border-white/[0.06] bg-ink">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            {settings?.about ||
              "Soluções de automação para WhatsApp com a personalidade da Nickzinha: atendimento mais rápido, tarefas simplificadas e controle total da sua contratação."}
          </p>
          <div className="mt-6 flex gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp de suporte" className="inline-flex size-10 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:border-pink/50 hover:text-white">
                <MessageCircle className="size-4" />
              </a>
            )}
            {settings?.support_email && (
              <a href={`mailto:${settings.support_email}`} aria-label="E-mail de suporte" className="inline-flex size-10 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:border-pink/50 hover:text-white">
                <Mail className="size-4" />
              </a>
            )}
            {settings?.instagram_url && (
              <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="inline-flex size-10 items-center justify-center rounded-xl border border-white/10 text-white/70 hover:border-pink/50 hover:text-white">
                <AtSign className="size-4" />
              </a>
            )}
          </div>
        </div>
        <FooterCol title="Loja" links={[["/bots", "Todos os bots"], ["/#planos", "Planos e preços"], ["/#como-funciona", "Como funciona"], ["/#faq", "Perguntas frequentes"]]} />
        <FooterCol title="Conta" links={[["/entrar", "Entrar"], ["/cadastro", "Criar conta"], ["/painel", "Meu painel"], ["/painel/pedidos", "Meus pedidos"]]} />
        <FooterCol title="Ajuda" links={[["/suporte", "Central de suporte"], ["/termos", "Termos de uso"], ["/privacidade", "Política de privacidade"]]} />
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {settings?.legal_name || settings?.business_name || "Nickzinha Bot"}
            {settings?.document ? ` · ${settings.document}` : ""}. Todos os direitos reservados.
          </p>
          <p>Pagamentos processados com segurança pelo Mercado Pago.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="font-display text-xs font-semibold text-white/50">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-sm text-white/70 transition-colors hover:text-white">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
