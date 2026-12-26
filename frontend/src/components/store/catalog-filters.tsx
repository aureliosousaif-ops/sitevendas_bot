"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/types";

const ORDERING = [
  { v: "", l: "Relevância" },
  { v: "price", l: "Menor preço" },
  { v: "-price", l: "Maior preço" },
  { v: "-created_at", l: "Mais recentes" },
  { v: "name", l: "Nome (A–Z)" },
];

export function CatalogFilters({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState(sp.get("search") ?? "");
  const [showPrice, setShowPrice] = useState(Boolean(sp.get("min_price") || sp.get("max_price")));
  const category = sp.get("category") ?? "";
  const ordering = sp.get("ordering") ?? "";

  const update = (patch: Record<string, string>) => {
    const q = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    q.delete("page");
    start(() => router.push(`/bots${q.toString() ? `?${q}` : ""}`, { scroll: false }));
  };

  // Busca com debounce
  useEffect(() => {
    const current = sp.get("search") ?? "";
    if (search === current) return;
    const t = setTimeout(() => update({ search: search.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <div className="my-10 space-y-4">
      <div className="flex flex-col gap-3 md:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Pesquisar bots</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, recurso ou uso…"
            className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.03] pl-11 pr-11 text-sm text-white placeholder:text-white/35 focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25"
          />
          {pending && <Loader2 className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-pink" aria-label="Atualizando" />}
        </label>
        <div className="flex gap-3">
          <label className="relative flex-1 md:w-52 md:flex-none">
            <span className="sr-only">Ordenar por</span>
            <select
              value={ordering}
              onChange={(e) => update({ ordering: e.target.value })}
              className="h-12 w-full appearance-none rounded-2xl border border-white/10 bg-ink-2 px-4 text-sm text-white focus:border-pink/60 focus:outline-none focus:ring-2 focus:ring-pink/25"
            >
              {ORDERING.map((o) => (
                <option key={o.v} value={o.v}>{o.l}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setShowPrice((v) => !v)}
            aria-expanded={showPrice}
            className={cn("inline-flex h-12 items-center gap-2 rounded-2xl border px-4 text-sm", showPrice ? "border-pink/50 bg-pink/10 text-white" : "border-white/10 text-white/80 hover:bg-white/5")}
          >
            <SlidersHorizontal className="size-4" /> Preço
          </button>
        </div>
      </div>

      {showPrice && <PriceFilter initialMin={sp.get("min_price") ?? ""} initialMax={sp.get("max_price") ?? ""} onApply={(min, max) => update({ min_price: min, max_price: max })} />}

      {categories.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Categorias">
          <Chip active={!category} onClick={() => update({ category: "" })}>Todos</Chip>
          {categories.map((c) => (
            <Chip key={c.id} active={category === c.slug} onClick={() => update({ category: category === c.slug ? "" : c.slug })}>
              {c.name} <span className="text-white/40">{c.bot_count}</span>
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
        active ? "border-pink/60 bg-pink/15 text-white" : "border-white/10 text-white/70 hover:border-white/25 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

function PriceFilter({ initialMin, initialMax, onApply }: { initialMin: string; initialMax: string; onApply: (min: string, max: string) => void }) {
  const [min, setMin] = useState(initialMin);
  const [max, setMax] = useState(initialMax);
  return (
    <form
      className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(min, max);
      }}
    >
      {[
        ["Preço mínimo (R$)", min, setMin],
        ["Preço máximo (R$)", max, setMax],
      ].map(([label, val, set]) => (
        <label key={label as string} className="flex flex-col gap-1.5 text-xs text-white/60">
          {label as string}
          <input
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={val as string}
            onChange={(e) => (set as (v: string) => void)(e.target.value)}
            className="h-11 w-40 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white focus:border-pink/60 focus:outline-none"
          />
        </label>
      ))}
      <button type="submit" className="h-11 rounded-xl bg-pink px-5 text-sm font-semibold text-white hover:bg-pink/90">Aplicar</button>
      {(min || max) && (
        <button type="button" onClick={() => { setMin(""); setMax(""); onApply("", ""); }} className="inline-flex h-11 items-center gap-1 px-2 text-sm text-white/60 hover:text-white">
          <X className="size-4" /> Limpar
        </button>
      )}
    </form>
  );
}
