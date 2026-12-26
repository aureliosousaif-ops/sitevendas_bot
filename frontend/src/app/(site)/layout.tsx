import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { FaqChat } from "@/components/site/faq-chat";
import { serverGet } from "@/lib/server-api";
import type { SiteFAQ, SiteSettings } from "@/lib/types";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, faqs] = await Promise.all([
    serverGet<SiteSettings>("site/settings/", 300),
    serverGet<SiteFAQ[]>("site/faqs/", 300),
  ]);
  return (
    <>
      <SiteHeader />
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
      <FaqChat faqs={faqs ?? []} supportWhatsapp={settings?.support_whatsapp} />
    </>
  );
}
