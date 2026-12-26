import Link from "next/link";
import Image from "next/image";
import { MASCOT } from "@/components/brand/mascot-assets";

export default function NotFound() {
  return (
    <main id="conteudo" className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 py-16 text-center">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-violet/20 via-ink to-ink" aria-hidden />
      <p className="font-display text-sm font-semibold text-blush">Erro 404</p>
      <div className="relative mt-6 w-full max-w-3xl overflow-hidden rounded-3xl border border-white/10 shadow-[0_40px_120px_-40px_rgba(236,72,153,0.6)]">
        <Image src={MASCOT.erro.src} width={MASCOT.erro.w} height={MASCOT.erro.h} alt="Nickzinha avisando: ops, página não encontrada" priority className="h-auto w-full" />
      </div>
      <h1 className="mt-10 text-3xl font-bold text-white sm:text-4xl">Essa página não existe por aqui.</h1>
      <p className="mt-3 max-w-md text-muted-foreground">A Nickzinha procurou em todos os cantos, mas o endereço pode ter mudado ou sido digitado errado.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn-neon inline-flex h-12 items-center justify-center rounded-2xl px-7 font-semibold text-white">Voltar ao início</Link>
        <Link href="/bots" className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/12 px-7 font-semibold text-white hover:bg-white/5">Ver os bots</Link>
      </div>
    </main>
  );
}
