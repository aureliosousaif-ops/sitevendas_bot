"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect } from "react";
import { MASCOT } from "@/components/brand/mascot";

export default function GlobalRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="conteudo" className="flex min-h-[80svh] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/10">
        <Image src={MASCOT.erro.src} width={MASCOT.erro.w} height={MASCOT.erro.h} alt="Nickzinha avisando que algo deu errado" className="h-auto w-full" />
      </div>
      <h1 className="mt-8 text-2xl font-bold text-white sm:text-3xl">Algo deu errado por aqui.</h1>
      <p className="mt-3 max-w-md text-muted-foreground">Já registramos o problema. Tente novamente — se persistir, fale com o suporte.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button onClick={reset} className="btn-neon inline-flex h-12 items-center justify-center rounded-2xl px-7 font-semibold text-white">Tentar novamente</button>
        <Link href="/suporte" className="inline-flex h-12 items-center justify-center rounded-2xl border border-white/12 px-7 font-semibold text-white hover:bg-white/5">Falar com o suporte</Link>
      </div>
    </main>
  );
}
