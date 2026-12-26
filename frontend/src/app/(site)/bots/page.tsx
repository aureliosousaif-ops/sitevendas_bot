import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogFilters } from "@/components/store/catalog-filters";
import { BotCard } from "@/components/store/bot-card";
import { Reveal } from "@/components/motion/reveal";
import { MascotMessage } from "@/components/brand/mascot";
import { serverGet } from "@/lib/server-api";
import type { BotListItem, Category, Paginated } from "@/lib/types";

export const metadata: Metadata = { title: "Bots para WhatsApp", description: "Catálogo de bots da Nickzinha Bot: atendimento, vendas, agendamentos e mais." };

type SP = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function BotsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const k of ["search", "category", "ordering", "min_price", "max_price", "page"]) {
    const v = one(sp[k]);
    if (v) params.set(k, v);
  }
  const [data, categories] = await Promise.all([
    serverGet<Paginated<BotListItem>>(`catalog/bots/?${params.toString()}`, 30),
    serverGet<Category[]>("catalog/categories/", 120),
  ]);
  const page = Number(one(sp.page) || 1);
  const totalPages = data ? Math.max(1, Math.ceil(data.count / 12)) : 1;
  const hasFilters = ["search", "category", "min_price", "max_price"].some((k) => one(sp[k]));

  const pageHref = (p: number) => {
    const q = new URLSearchParams(params);
    q.set("page", String(p));
    return `/bots?${q.toString()}`;
  };

  return (
    <div className="relative pt-28 sm:pt-32">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-gradient-to-b from-violet/20 via-pink/5 to-transparent" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <Reveal>
          <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">
            Bots para WhatsApp
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">Encontre a automação certa. Filtre por categoria, preço ou pesquise pelo que você precisa.</p>
        </Reveal>

        <Suspense fallback={<div className="my-10 h-12 rounded-2xl bg-white/[0.03]" />}>
          <CatalogFilters categories={categories ?? []} />
        </Suspense>

        {data === null ? (
          <MascotMessage title="Ops! Não consegui falar com a loja agora." className="max-w-xl">
            O catálogo está temporariamente indisponível. Tente novamente em instantes.
          </MascotMessage>
        ) : data.results.length === 0 ? (
          <MascotMessage
            title={hasFilters ? "Não encontrei bots com esses filtros." : "O catálogo ainda está sendo preparado."}
            className="max-w-xl"
            action={hasFilters ? <Link href="/bots" className="text-sm font-semibold text-blush hover:text-white">Limpar filtros</Link> : undefined}
          >
            {hasFilters ? "Tente outros termos ou remova algum filtro." : "Volte em breve para conhecer as soluções."}
          </MascotMessage>
        ) : (
          <>
            <p className="mb-6 text-sm text-white/50" aria-live="polite">
              {data.count} {data.count === 1 ? "bot encontrado" : "bots encontrados"}
            </p>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.results.map((b, i) => (
                <Reveal key={b.id} delay={(i % 3) * 0.05} className="h-full">
                  <BotCard bot={b} />
                </Reveal>
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Paginação" className="mt-12 flex items-center justify-center gap-2">
                {page > 1 && <Link href={pageHref(page - 1)} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5">Anterior</Link>}
                <span className="px-3 text-sm text-white/60">Página {page} de {totalPages}</span>
                {page < totalPages && <Link href={pageHref(page + 1)} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white hover:bg-white/5">Próxima</Link>}
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
