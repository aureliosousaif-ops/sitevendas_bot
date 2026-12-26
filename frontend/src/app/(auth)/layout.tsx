import { Logo } from "@/components/brand/logo";
import { MascotFrame } from "@/components/brand/mascot";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="conteudo" className="grid min-h-[100svh] lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{children}</div>
      </div>
      <div className="relative hidden flex-col justify-center gap-10 overflow-hidden border-l border-white/[0.06] bg-gradient-to-br from-[#2a0f2a] via-ink-2 to-ink px-12 py-16 lg:flex">
        <div className="bg-grid absolute inset-0 opacity-60" aria-hidden />
        <div className="relative max-w-sm">
          <p className="font-display text-3xl font-bold leading-tight text-white">
            Bem-vindo(a) ao lado mais inteligente do WhatsApp.
          </p>
          <p className="mt-4 text-white/65">Acompanhe pedidos, pagamentos e a ativação dos seus bots em um só lugar.</p>
        </div>
        <MascotFrame variant="hero" className="relative w-full max-w-md self-center" sizes="40vw" />
      </div>
    </main>
  );
}
