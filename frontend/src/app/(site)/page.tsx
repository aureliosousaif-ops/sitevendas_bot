import Link from "next/link";
import { Star } from "lucide-react";
import { Intro } from "@/components/site/intro";
import { GroupChat, Hero } from "@/components/site/hero";
import { Section, SectionHeading } from "@/components/site/section";
import { PlanCard } from "@/components/store/plan-card";
import { FaqList } from "@/components/site/faq-list";
import { Mascot, MascotMessage } from "@/components/brand/mascot";
import { serverGet } from "@/lib/server-api";
import type { PlansOverview, SiteFAQ, Testimonial } from "@/lib/types";

const STEPS = [
  { t: "Escolha o plano", d: "Mensal, trimestral ou anual. O VIP é um adicional opcional." },
  { t: "Crie sua conta", d: "Um cadastro rápido para acompanhar pedido, pagamento e ativação." },
  { t: "Pague com Pix ou cartão", d: "O pedido só é confirmado depois que o Mercado Pago aprova." },
  { t: "Mande o link do grupo", d: "Envie o link de convite no privado do dono pelo WhatsApp. Ele ativa a Nickzinha para você." },
];

const ACTION = [
  { time: "21:04", t: "Alguém entrou", d: "A Nickzinha manda as boas-vindas e lembra das regras." },
  { time: "21:06", t: "Chegou um link", d: "A mensagem é apagada e quem mandou leva uma advertência." },
  { time: "23:00", t: "Hora de dormir", d: "Um admin manda /fechargp e só os admins falam até de manhã." },
];

export default async function HomePage() {
  const [plans, testimonials, faqs] = await Promise.all([
    serverGet<PlansOverview>("site/plans-overview/"),
    serverGet<Testimonial[]>("site/testimonials/"),
    serverGet<SiteFAQ[]>("site/faqs/"),
  ]);

  return (
    <>
      <Intro />
      <Hero />

      {/* Em ação: a conversa mostra o bot trabalhando */}
      <Section className="border-y border-white/[0.06] bg-ink-2/50">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="order-2 flex justify-center lg:order-1">
            <GroupChat />
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeading title="Uma noite comum no grupo" description="Sem ninguém precisar ficar de olho no celular." />
            <ol className="-mt-4 space-y-6 border-l border-pink/30 pl-6">
              {ACTION.map((a) => (
                <li key={a.time} className="relative">
                  <span className="absolute -left-[29px] top-1.5 size-2.5 rotate-45 bg-pink" aria-hidden />
                  <p className="font-display text-sm font-semibold text-blush">{a.time}</p>
                  <p className="mt-1 font-display text-lg font-semibold text-white">{a.t}</p>
                  <p className="mt-1 text-white/60">{a.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* Planos */}
      <Section id="planos">
        <SectionHeading
          title="Escolha seu plano"
          description="Você vê o valor final antes de pagar. Quanto mais longo o plano, menor o preço por mês."
          action={<Link href="/bots" className="font-display text-sm font-semibold text-blush hover:text-white">Ver os bots da loja</Link>}
        />
        {plans && plans.length > 0 ? (
          <div className="space-y-14">
            {plans.slice(0, 3).map((group) => (
              <div key={group.bot.slug}>
                <div className="mb-5 flex items-center gap-4">
                  <h3 className="font-display text-xl font-semibold text-white">{group.bot.name}</h3>
                  <span className="h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" aria-hidden />
                  <Link href={`/bots/${group.bot.slug}`} className="text-sm text-blush hover:text-white">Detalhes</Link>
                </div>
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {group.plans.map((p) => (
                    <PlanCard key={p.id} plan={p} botSlug={group.bot.slug} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <MascotMessage
            title={plans === null ? "Não consegui carregar os planos agora." : "Os planos aparecem aqui assim que forem cadastrados."}
            className="max-w-xl"
          >
            {plans === null ? "Tente de novo em alguns instantes." : undefined}
          </MascotMessage>
        )}
      </Section>

      {/* Como funciona: é uma sequência, por isso os números */}
      <Section id="como-funciona" className="bg-ink-2/50">
        <SectionHeading title="Do pagamento ao grupo em quatro passos" />
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="hud hud-sm">
              <div className="hud-in p-6">
                <span className="font-display text-4xl font-bold text-pink/80">{i + 1}</span>
                <h3 className="mt-4 font-display text-lg font-semibold text-white">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {testimonials && testimonials.length > 0 && (
        <Section>
          <SectionHeading title="Quem já usa no grupo" />
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="hud hud-sm">
                <div className="hud-in flex h-full flex-col p-7">
                  <div className="flex gap-0.5" aria-label={`${t.rating} de 5 estrelas`}>
                    {Array.from({ length: 5 }).map((_, k) => (
                      <Star key={k} className={k < t.rating ? "size-4 fill-pink text-pink" : "size-4 text-white/15"} aria-hidden />
                    ))}
                  </div>
                  <blockquote className="mt-5 flex-1 text-sm leading-relaxed text-white/80">“{t.content}”</blockquote>
                  <figcaption className="mt-6">
                    <p className="font-semibold text-white">{t.name}</p>
                    {t.role && <p className="text-xs text-white/50">{t.role}</p>}
                  </figcaption>
                </div>
              </figure>
            ))}
          </div>
        </Section>
      )}

      <Section id="faq">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeading title="Perguntas frequentes" description="Não achou o que procurava? Fale com o suporte pelo WhatsApp." />
          {faqs && faqs.length > 0 ? (
            <FaqList items={faqs} />
          ) : (
            <MascotMessage title="As perguntas frequentes serão publicadas em breve." action={<Link href="/suporte" className="text-sm font-semibold text-blush">Falar com o suporte</Link>} />
          )}
        </div>
      </Section>

      {/* Chamada final */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="hud hud-hot mx-auto max-w-7xl [--cut:28px]">
          <div className="hud-in relative grid items-end overflow-hidden bg-gradient-to-br from-[#2a0f2a] via-[#160d1f] to-[#0d0b12] md:grid-cols-[1.3fr_1fr]">
            <div className="bg-grid absolute inset-0 opacity-60" aria-hidden />
            <div className="relative p-8 sm:p-14">
              <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-5xl">Coloque a Nickzinha no seu grupo hoje.</h2>
              <p className="mt-4 max-w-lg text-white/70">Planos a partir de R$ 30 por mês. Depois do pagamento, é só mandar o link do grupo no WhatsApp do dono.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/#planos" className="btn-cut inline-flex h-12 items-center justify-center bg-white px-8 font-display font-semibold text-ink hover:bg-blush">Ver planos</Link>
                <Link href="/cadastro" className="btn-cut inline-flex h-12 items-center justify-center bg-white/10 px-8 font-display font-semibold text-white hover:bg-white/20">Criar minha conta</Link>
              </div>
            </div>
            <Mascot variant="bust" className="relative mx-auto hidden w-full max-w-sm md:block" sizes="30vw" alt="" />
          </div>
        </div>
      </section>
    </>
  );
}
