import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Check, ExternalLink, ListChecks, MonitorSmartphone, PlayCircle, Plug } from "lucide-react";
import { serverGet } from "@/lib/server-api";
import { media } from "@/lib/format";
import { botImage, botShareImage } from "@/components/brand/art-assets";
import { PlanCard } from "@/components/store/plan-card";
import { FaqList } from "@/components/site/faq-list";
import { Reveal } from "@/components/motion/reveal";
import { MascotFrame, MascotMessage } from "@/components/brand/mascot";
import type { BotDetail } from "@/lib/types";

type Params = Promise<{ slug: string }>;

const INTEGRATION_LABEL: Record<string, string> = {
  whatsapp_cloud_api: "WhatsApp Business Platform (API oficial)",
  manual: "Ativação assistida pela equipe",
  custom: "Integração personalizada",
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const bot = await serverGet<BotDetail>(`catalog/bots/${encodeURIComponent(slug)}/`);
  if (!bot) return { title: "Bot não encontrado" };
  return { title: bot.name, description: bot.tagline, openGraph: { images: [botShareImage(bot)] } };
}

export default async function BotPage({ params }: { params: Params }) {
  const { slug } = await params;
  const bot = await serverGet<BotDetail>(`catalog/bots/${encodeURIComponent(slug)}/`);
  if (!bot) notFound();
  const img = botImage(bot);

  return (
    <div className="relative pt-24 sm:pt-28">
      <div className="absolute inset-x-0 top-0 -z-10 h-[560px] bg-gradient-to-b from-violet/25 via-pink/10 to-transparent" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <Link href="/bots" className="inline-flex items-center gap-2 py-3 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="size-4" /> Voltar ao catálogo
        </Link>

        {/* Cabeçalho do produto */}
        <div className="mt-4 grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <div className="flex flex-wrap gap-2">
              {bot.category && <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/70">{bot.category.name}</span>}
              <span className="rounded-full border border-violet/40 bg-violet/10 px-3 py-1 text-xs text-violet-200">{INTEGRATION_LABEL[bot.integration_type] ?? "Integração"}</span>
            </div>
            <h1 className="mt-5 text-4xl font-bold leading-tight text-white sm:text-5xl">{bot.name}</h1>
            <p className="mt-4 max-w-xl text-lg text-white/70">{bot.tagline}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#planos" className="btn-neon inline-flex h-12 items-center justify-center rounded-2xl px-7 font-semibold text-white">Ver planos e contratar</a>
              {bot.demo_url && (
                <a href={bot.demo_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/12 px-6 font-semibold text-white hover:bg-white/5">
                  <PlayCircle className="size-4" /> Ver demonstração
                </a>
              )}
            </div>
          </Reveal>
          <Reveal delay={0.1} className="relative">
            {img ? (
              <div className="hud hud-hot [--cut:24px]">
                <div className="hud-in relative aspect-[4/3] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt={`Imagem do ${bot.name}`} className="size-full object-cover" />
                </div>
              </div>
            ) : (
              <MascotFrame className="mx-auto max-w-md" sizes="(max-width: 1024px) 90vw, 35vw" priority />
            )}
          </Reveal>
        </div>

        <div className="mt-20 grid gap-12 lg:grid-cols-[1.4fr_0.6fr]">
          <div className="space-y-14">
            <Reveal>
              <h2 className="text-2xl font-bold text-white">Sobre o bot</h2>
              <div className="prose-nb mt-5 whitespace-pre-line">{bot.description}</div>
            </Reveal>

            {bot.features.length > 0 && (
              <Reveal>
                <h2 className="flex items-center gap-3 text-2xl font-bold text-white"><ListChecks className="size-6 text-pink" /> Recursos</h2>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {bot.features.map((f) => (
                    <li key={f} className="glow-border flex items-start gap-3 rounded-2xl p-4 text-sm text-white/85">
                      <Check className="mt-0.5 size-4 shrink-0 text-pink" /> {f}
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}

            {bot.gallery.length > 0 && (
              <Reveal>
                <h2 className="text-2xl font-bold text-white">Demonstração</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {bot.gallery.map((g) => (
                    <figure key={g.id} className="overflow-hidden rounded-2xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={media(g.image)!} alt={g.caption || bot.name} loading="lazy" className="w-full" />
                      {g.caption && <figcaption className="p-3 text-xs text-white/60">{g.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              </Reveal>
            )}
          </div>

          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
            {bot.compatibility.length > 0 && (
              <InfoBox icon={MonitorSmartphone} title="Compatibilidade">
                <ul className="space-y-2">{bot.compatibility.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-pink" />{c}</li>)}</ul>
              </InfoBox>
            )}
            {bot.requirements && <InfoBox icon={Plug} title="Requisitos"><p className="whitespace-pre-line">{bot.requirements}</p></InfoBox>}
            {bot.documentation_url && (
              <a href={bot.documentation_url} target="_blank" rel="noopener noreferrer" className="glow-border flex items-center justify-between rounded-2xl p-5 text-sm text-white hover:text-blush">
                <span className="flex items-center gap-3"><BookOpen className="size-5 text-pink" /> Documentação</span>
                <ExternalLink className="size-4" />
              </a>
            )}
          </aside>
        </div>

        {/* Planos */}
        <section id="planos" className="mt-24 scroll-mt-24">
          <Reveal className="mb-10">
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Escolha como contratar o {bot.name}</h2>
          </Reveal>
          {bot.plans.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {bot.plans.map((p, i) => (
                <Reveal key={p.id} delay={i * 0.06} className="h-full">
                  <PlanCard plan={p} botSlug={bot.slug} botName={bot.name} />
                </Reveal>
              ))}
            </div>
          ) : (
            <MascotMessage title="Este bot ainda não tem planos disponíveis." className="max-w-xl" action={<Link href="/suporte" className="text-sm font-semibold text-blush">Fale com a gente</Link>} />
          )}
        </section>

        {bot.activation_instructions && (
          <Reveal className="mt-20">
            <div className="glow-border rounded-3xl p-8">
              <h2 className="text-xl font-bold text-white">Como é a ativação</h2>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{bot.activation_instructions}</p>
            </div>
          </Reveal>
        )}

        {bot.faqs.length > 0 && (
          <section className="mt-20">
            <h2 className="mb-8 text-3xl font-bold text-white">Perguntas sobre o {bot.name}</h2>
            <FaqList items={bot.faqs} />
          </section>
        )}
      </div>
    </div>
  );
}

function InfoBox({ icon: I, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div className="glow-border rounded-2xl p-5">
      <h2 className="flex items-center gap-3 font-display text-sm font-semibold text-white"><I className="size-5 text-pink" /> {title}</h2>
      <div className="mt-4 text-sm text-white/70">{children}</div>
    </div>
  );
}
