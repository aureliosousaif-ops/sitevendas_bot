"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CrudManager, ResourceForm, yesNo, type FieldDef } from "@/components/admin/crud";
import { AsyncState, Card, btnGhost } from "@/components/dashboard/ui";
import { useApi } from "@/lib/use-api";
import { api } from "@/lib/api";
import { media, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Paginated } from "@/lib/types";
import type { AdminBot } from "../page";

const PERIODS = [
  { value: "one_time", label: "Pagamento único" },
  { value: "monthly", label: "Mensal" },
  { value: "quarterly", label: "Trimestral" },
  { value: "yearly", label: "Anual" },
  { value: "daily", label: "Por dia (preço = valor de cada dia)" },
  { value: "support", label: "Apoio de valor livre (preço = mínimo)" },
  { value: "coins", label: "Moedas (preço = cada 10 mil moedas)" },
];
const PERIOD_LABEL = Object.fromEntries(PERIODS.map((p) => [p.value, p.label]));

const PLAN_FIELDS: FieldDef[] = [
  { name: "name", label: "Nome do plano", required: true },
  { name: "billing_period", label: "Cobrança", type: "select", options: PERIODS, required: true },
  { name: "price", label: "Preço (R$)", type: "decimal", required: true },
  { name: "min_days", label: "Mínimo de dias (plano por dia) ou de pacotes de 10 mil (moedas)", type: "number", defaultValue: 15 },
  { name: "order", label: "Ordem", type: "number", defaultValue: 0 },
  { name: "description", label: "Descrição", type: "textarea" },
  { name: "features", label: "Recursos do plano", type: "list" },
  { name: "is_active", label: "Ativo", type: "checkbox", defaultValue: true },
  { name: "is_highlighted", label: "Destacar (mais escolhido)", type: "checkbox" },
];
const FAQ_FIELDS: FieldDef[] = [
  { name: "question", label: "Pergunta", required: true, full: true },
  { name: "answer", label: "Resposta", type: "textarea", required: true },
  { name: "order", label: "Ordem", type: "number", defaultValue: 0 },
];

type Category = { id: number; name: string };
type BotImage = { id: number; image: string; caption: string; order: number };

export default function EditarBot({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "novo";
  const router = useRouter();
  const [tab, setTab] = useState<"dados" | "planos" | "faq" | "galeria">("dados");
  const bot = useApi<AdminBot>(isNew ? null : `admin/bots/${encodeURIComponent(id)}/`);
  const cats = useApi<Paginated<Category>>("admin/categories/?page_size=100");

  const fields: FieldDef[] = [
    { name: "name", label: "Nome", required: true },
    { name: "slug", label: "Slug (URL)", hint: "Deixe vazio para gerar automaticamente." },
    { name: "category", label: "Categoria", type: "select", options: cats.data?.results.map((c) => ({ value: c.id, label: c.name })) ?? [] },
    { name: "integration_type", label: "Tipo de integração", type: "select", required: true, options: [
      { value: "whatsapp_cloud_api", label: "WhatsApp Business Platform (oficial)" },
      { value: "manual", label: "Ativação assistida (manual)" },
      { value: "custom", label: "Personalizada" },
    ] },
    { name: "tagline", label: "Chamada curta", full: true, required: true },
    { name: "description", label: "Descrição completa", type: "textarea" },
    { name: "features", label: "Recursos", type: "list" },
    { name: "compatibility", label: "Compatibilidade", type: "list" },
    { name: "requirements", label: "Requisitos", type: "textarea" },
    { name: "activation_instructions", label: "Instruções de ativação", type: "textarea" },
    { name: "documentation_url", label: "URL da documentação", type: "url" },
    { name: "demo_url", label: "URL da demonstração", type: "url" },
    { name: "order", label: "Ordem de exibição", type: "number", defaultValue: 0 },
    { name: "is_active", label: "Ativo na loja", type: "checkbox", defaultValue: true },
    { name: "is_featured", label: "Destaque na página inicial", type: "checkbox" },
  ];

  async function save(body: Record<string, unknown>) {
    if (!body.slug) delete body.slug;
    if (isNew) {
      const created = await api<AdminBot>("admin/bots/", { method: "POST", body });
      toast.success("Bot criado! Agora adicione imagem e planos.");
      router.replace(`/admin/produtos/${created.id}`);
    } else {
      bot.setData(await api<AdminBot>(`admin/bots/${id}/`, { method: "PATCH", body }));
      toast.success("Alterações salvas.");
    }
  }

  async function remove() {
    if (!confirm("Excluir este bot? Se houver pedidos, prefira apenas desativá-lo.")) return;
    try { await api(`admin/bots/${id}/`, { method: "DELETE" }); toast.success("Bot excluído."); router.replace("/admin/produtos"); }
    catch (e) { toast.error((e as Error).message); }
  }

  const ready = isNew || bot.data;
  return (
    <>
      <Link href="/admin/produtos" className="mb-6 inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"><ArrowLeft className="size-4" /> Produtos</Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">{isNew ? "Novo bot" : bot.data?.name ?? "Bot"}</h1>
        {!isNew && bot.data && (
          <div className="flex gap-2">
            <a href={`/bots/${bot.data.slug}`} target="_blank" rel="noopener noreferrer" className={btnGhost}>Ver na loja <ExternalLink className="size-3.5" /></a>
            <button onClick={remove} className={cn(btnGhost, "hover:border-red-400/40 hover:text-red-300")}><Trash2 className="size-4" /> Excluir</button>
          </div>
        )}
      </div>
      {!isNew && (
        <div className="mb-6 flex gap-1 overflow-x-auto border-b border-white/10" role="tablist">
          {(["dados", "planos", "faq", "galeria"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 px-4 py-3 text-sm", tab === t ? "border-pink text-white" : "border-transparent text-white/55 hover:text-white")}>
              {{ dados: "Dados", planos: "Planos e preços", faq: "Perguntas", galeria: "Imagens" }[t]}
            </button>
          ))}
        </div>
      )}
      <AsyncState loading={!isNew && (bot.loading || cats.loading)} error={bot.error} onRetry={bot.reload}>
        {ready && tab === "dados" && (
          <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
            <Card><ResourceForm key={bot.data?.updated_at ?? "new"} fields={fields} initial={bot.data} onSubmit={save} submitLabel={isNew ? "Criar bot" : "Salvar"} /></Card>
            {!isNew && bot.data && <CoverUpload bot={bot.data} onChange={bot.setData} />}
          </div>
        )}
        {!isNew && tab === "planos" && (
          <CrudManager endpoint="plans" title="Planos" fields={PLAN_FIELDS} extraQuery={{ bot: id }} defaults={{ bot: Number(id) }} pageSize={100}
            columns={[
              { label: "Plano", render: (p) => <span className="text-white">{String(p.name)}</span> },
              { label: "Cobrança", render: (p) => PERIOD_LABEL[String(p.billing_period)] },
              { label: "Preço", render: (p) => money(String(p.price)) },
              { label: "Ativo", render: (p) => yesNo(p.is_active) },
              { label: "Destaque", render: (p) => yesNo(p.is_highlighted) },
            ]} />
        )}
        {!isNew && tab === "faq" && (
          <CrudManager endpoint="bot-faqs" title="Perguntas" fields={FAQ_FIELDS} extraQuery={{ bot: id }} defaults={{ bot: Number(id) }} pageSize={100}
            columns={[{ label: "Pergunta", render: (f) => <span className="text-white">{String(f.question)}</span> }, { label: "Ordem", render: (f) => String(f.order) }]} />
        )}
        {!isNew && tab === "galeria" && <Gallery botId={Number(id)} />}
      </AsyncState>
    </>
  );
}

function CoverUpload({ bot, onChange }: { bot: AdminBot; onChange: (b: AdminBot) => void }) {
  const [busy, setBusy] = useState(false);
  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Imagem maior que 5 MB."); return; }
    const fd = new FormData();
    fd.append("image", file);
    setBusy(true);
    try { onChange(await api<AdminBot>(`admin/bots/${bot.id}/`, { method: "PATCH", body: fd })); toast.success("Imagem atualizada."); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <Card className="h-fit">
      <h2 className="font-display text-sm font-semibold text-white">Imagem de capa</h2>
      <div className="mt-4 aspect-[16/10] overflow-hidden rounded-xl bg-gradient-to-br from-violet/30 to-pink/30">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {bot.image ? <img src={media(bot.image)!} alt="" className="size-full object-cover" /> : <p className="flex size-full items-center justify-center p-4 text-center text-xs text-white/50">Sem imagem: a loja usa a Nickzinha como capa.</p>}
      </div>
      <label className={cn(btnGhost, "mt-4 w-full cursor-pointer", busy && "opacity-50")}>
        <ImagePlus className="size-4" /> {busy ? "Enviando…" : "Enviar imagem"}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      <p className="mt-2 text-xs text-white/40">PNG, JPG ou WebP até 5 MB. Proporção 16:10.</p>
    </Card>
  );
}

function Gallery({ botId }: { botId: number }) {
  const { data, error, loading, reload } = useApi<Paginated<BotImage>>(`admin/bot-images/?bot=${botId}&page_size=100`);
  const [busy, setBusy] = useState(false);
  async function add(file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.append("bot", String(botId));
    fd.append("image", file);
    fd.append("caption", "");
    setBusy(true);
    try { await api("admin/bot-images/", { method: "POST", body: fd }); await reload(); toast.success("Imagem adicionada."); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  }
  async function del(img: BotImage) {
    if (!confirm("Remover esta imagem?")) return;
    try { await api(`admin/bot-images/${img.id}/`, { method: "DELETE" }); await reload(); } catch (e) { toast.error((e as Error).message); }
  }
  async function caption(img: BotImage, value: string) {
    if (value === img.caption) return;
    try { await api(`admin/bot-images/${img.id}/`, { method: "PATCH", body: { caption: value } }); toast.success("Legenda salva."); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <div>
      <label className={cn(btnGhost, "mb-5 cursor-pointer", busy && "opacity-50")}>
        <ImagePlus className="size-4" /> {busy ? "Enviando…" : "Adicionar imagem de demonstração"}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => add(e.target.files?.[0])} />
      </label>
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle="Nenhuma imagem de demonstração.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.results.map((img) => (
            <Card key={img.id} className="p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media(img.image)!} alt="" className="aspect-video w-full rounded-lg object-cover" />
              <div className="mt-3 flex gap-2">
                <input defaultValue={img.caption} onBlur={(e) => caption(img, e.target.value)} placeholder="Legenda" aria-label="Legenda" className="h-10 flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-sm text-white" />
                <button onClick={() => del(img)} className="inline-flex size-10 items-center justify-center rounded-lg text-white/60 hover:bg-red-500/10 hover:text-red-300" aria-label="Remover"><Trash2 className="size-4" /></button>
              </div>
            </Card>
          ))}
        </div>
      </AsyncState>
    </div>
  );
}
