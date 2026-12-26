"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Pager, Table, Td, btnPrimary } from "@/components/dashboard/ui";
import { yesNo } from "@/components/admin/crud";
import { useApi } from "@/lib/use-api";
import { media } from "@/lib/format";
import { qs } from "@/lib/api";
import type { Paginated } from "@/lib/types";

export type AdminBot = {
  id: number; category: number | null; name: string; slug: string; tagline: string; description: string; image: string | null;
  features: string[]; compatibility: string[]; requirements: string; activation_instructions: string; documentation_url: string;
  demo_url: string; integration_type: string; is_active: boolean; is_featured: boolean; order: number; created_at: string; updated_at: string;
};

export default function Produtos() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const { data, error, loading, reload } = useApi<Paginated<AdminBot>>(`admin/bots/${qs({ page, search, is_active: active })}`);
  return (
    <>
      <PageHeader title="Produtos" description="Bots exibidos na loja. Alterações aparecem no site em até 1 minuto." action={<Link href="/admin/produtos/novo" className={btnPrimary}><Plus className="size-4" /> Novo bot</Link>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative sm:w-80">
          <span className="sr-only">Buscar</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por nome…" className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-sm text-white focus:border-pink/60 focus:outline-none" />
        </label>
        <select value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-white/10 bg-ink-2 px-3 text-sm text-white" aria-label="Filtrar por status">
          <option value="">Todos</option><option value="true">Ativos</option><option value="false">Inativos</option>
        </select>
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhum bot cadastrado." emptyAction={<Link href="/admin/produtos/novo" className="text-sm font-semibold text-blush">Cadastrar o primeiro</Link>}>
        <Table head={["Bot", "Slug", "Ativo", "Destaque", "Ordem", ""]}>
          {data?.results.map((b) => (
            <tr key={b.id}>
              <Td>
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={media(b.image) ?? "/mascot/nickzinha-face-v4.webp"} alt="" className="size-10 rounded-lg object-cover" />
                  <div><p className="font-medium text-white">{b.name}</p><p className="line-clamp-1 text-xs text-white/45">{b.tagline}</p></div>
                </div>
              </Td>
              <Td className="font-mono text-xs text-white/55">{b.slug}</Td>
              <Td>{yesNo(b.is_active)}</Td>
              <Td>{yesNo(b.is_featured)}</Td>
              <Td>{b.order}</Td>
              <Td><Link href={`/admin/produtos/${b.id}`} className="text-blush hover:text-white">Editar</Link></Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} onPage={setPage} />}
      </AsyncState>
    </>
  );
}
