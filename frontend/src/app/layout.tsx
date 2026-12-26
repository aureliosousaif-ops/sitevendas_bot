import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/components/providers/auth-provider";
import "./globals.css";

// Chakra Petch: cortes angulares de HUD de jogo, para títulos, preços e rótulos curtos.
const display = Chakra_Petch({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });
const body = Plus_Jakarta_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  // A hospedagem só entrega as variáveis quando o site inicia, depois do build que pré-renderiza a
  // página inicial; por isso o domínio oficial é o padrão (prévias de link precisam de URL pública).
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://nickzinha.cubehost.dev"),
  title: { default: "Nickzinha Bot — Seu WhatsApp, muito mais inteligente", template: "%s · Nickzinha Bot" },
  description:
    "Soluções inteligentes para automatizar seu atendimento, simplificar tarefas e transformar a maneira como você utiliza o WhatsApp.",
  openGraph: { images: [{ url: "/art/og-home.jpg", width: 1200, height: 630, alt: "Nickzinha Bot: seu grupo, no controle" }], locale: "pt_BR", type: "website", siteName: "Nickzinha Bot" },
  twitter: { card: "summary_large_image", images: ["/art/og-home.jpg"] },
};

export const viewport: Viewport = { themeColor: "#09090d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: a intro (components/site/intro.tsx) adiciona nb-seen/nb-skip ao <html> antes da hidratação.
    <html lang="pt-BR" suppressHydrationWarning className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#conteudo" className="sr-only z-[100] rounded-lg bg-pink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Pular para o conteúdo
        </a>
        <AuthProvider>{children}</AuthProvider>
        <Toaster theme="dark" position="top-center" richColors />
      </body>
    </html>
  );
}
