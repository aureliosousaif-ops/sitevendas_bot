"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { Gamepad2, Link2Off, PartyPopper, ShieldCheck } from "lucide-react";
import { Mascot, MASCOT } from "@/components/brand/mascot";

/** Habilidades reais do Nickzinha Bot (do código do bot), mostradas como slots de personagem. */
const SKILLS = [
  { icon: Link2Off, name: "Anti-link", text: "Apaga links e convites e adverte quem mandou." },
  { icon: PartyPopper, name: "Boas-vindas", text: "Recebe quem chega com sua legenda e seu fundo." },
  { icon: ShieldCheck, name: "Admin por comando", text: "Abre, fecha, promove e bane sem sair da conversa." },
  { icon: Gamepad2, name: "Diversão", text: "Jogos, figurinhas, downloads e rankings do grupo." },
];

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden pb-16 pt-24 sm:pt-28 lg:pb-24 lg:pt-32">
      <div className="bg-grid absolute inset-0 -z-20 [mask-image:linear-gradient(180deg,black,transparent_85%)]" aria-hidden />
      <div className="absolute left-[8%] top-24 -z-10 size-[520px] rounded-full bg-pink/20 blur-[150px]" aria-hidden />

      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-10">
        {/* Texto e ações */}
        <div className="lg:col-start-2 lg:pt-6">
          <p className="flex items-center gap-2 font-display text-sm font-semibold text-blush">
            <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400" aria-hidden />
            Nickzinha está online
          </p>
          <h1 className="mt-4 text-balance text-[42px] font-bold leading-[0.98] text-white sm:text-6xl xl:text-7xl">
            SEU WHATSAPP, MUITO MAIS INTELIGENTE.
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-white/70 sm:text-lg">
            A Nickzinha entra no seu grupo como admin e cuida de tudo: apaga links, recebe quem chega, fecha o grupo na hora certa e
            ainda anima a galera.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/#planos" className="btn-neon btn-cut inline-flex h-13 items-center justify-center px-8 font-display text-base font-semibold text-white">
              Ver planos
            </Link>
            <Link href="/bots/nickzinha-bot" className="btn-cut inline-flex h-13 items-center justify-center bg-white/[0.06] px-8 font-display text-base font-semibold text-white hover:bg-white/[0.12]">
              Todos os comandos
            </Link>
          </div>
        </div>

        {/* Retrato da personagem */}
        <div className="mx-auto w-full max-w-[440px] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:max-w-none">
          <div className="reticle">
            <div className="hud hud-hot [--cut:28px]">
              <div className="hud-in scanlines relative overflow-hidden">
                <Mascot variant="hero" priority sizes="(max-width: 1024px) 90vw, 46vw" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#09090d] via-[#09090d]/85 to-transparent px-6 pb-6 pt-20">
                  <p className="font-display text-4xl font-bold leading-none text-white sm:text-5xl">Nickzinha</p>
                  <p className="mt-2 text-sm text-blush">Bot para grupos de WhatsApp</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Habilidades */}
        <ul className="grid gap-3 sm:grid-cols-2 lg:col-start-2" aria-label="Habilidades da Nickzinha">
          {SKILLS.map(({ icon: I, name, text }) => (
            <li key={name} className="hud hud-sm">
              <div className="hud-in flex gap-4 p-4">
                <span className="flex size-11 shrink-0 items-center justify-center bg-gradient-to-br from-pink/30 to-violet/30 text-blush [clip-path:polygon(8px_0,100%_0,100%_calc(100%-8px),calc(100%-8px)_100%,0_100%,0_8px)]">
                  <I className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-display text-base font-semibold text-white">{name}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-white/60">{text}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Conversa ilustrativa: o que o bot faz num grupo (boas-vindas, anti-link, fechar grupo). */
const CHAT: { kind: "system" | "member" | "admin" | "bot" | "deleted"; who?: string; text: string; time?: string }[] = [
  { kind: "system", text: "Ana entrou usando o link de convite" },
  { kind: "bot", text: "Bem-vinda, @Ana! 💜 Leia as regras com /regras e aproveite o grupo.", time: "21:04" },
  { kind: "deleted", who: "Leo", text: "Mensagem apagada pela Nickzinha" },
  { kind: "bot", text: "🛡️ Anti-link: link removido. @Leo, essa é a sua 1ª advertência.", time: "21:06" },
  { kind: "admin", who: "Carla (admin)", text: "/fechargp", time: "23:00" },
  { kind: "bot", text: "🔒 Grupo fechado. Agora só os admins enviam mensagens.", time: "23:00" },
];

export function GroupChat() {
  const reduce = useReducedMotion();
  return (
    <figure className="hud w-full max-w-[460px]">
      <div className="hud-in">
        <figcaption className="flex items-center gap-3 border-b border-white/[0.06] bg-white/[0.03] px-5 py-4">
          <span className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-violet to-pink font-display text-sm font-bold text-white">GC</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-white">Galera da Comunidade</span>
            <span className="block text-xs text-white/50">248 membros, Nickzinha é admin</span>
          </span>
        </figcaption>
        <motion.ol
          className="space-y-3 px-4 py-5"
          aria-label="Exemplo de conversa com o Nickzinha Bot num grupo"
          initial={reduce ? false : "hidden"}
          whileInView="shown"
          viewport={{ once: true, amount: 0.4 }}
          variants={{ shown: { transition: { staggerChildren: 0.45 } } }}
        >
          {CHAT.map((m, i) => (
            <motion.li key={i} variants={{ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: { duration: 0.4 } } }}>
              <Bubble {...m} />
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </figure>
  );
}

function Bubble({ kind, who, text, time }: (typeof CHAT)[number]) {
  if (kind === "system")
    return <p className="mx-auto w-fit rounded-full bg-white/[0.06] px-3 py-1 text-center text-[11px] text-white/55">{text}</p>;
  if (kind === "bot")
    return (
      <div className="flex items-end gap-2">
        <Image src={MASCOT.avatar.src} width={28} height={28} alt="" className="size-7 shrink-0 rounded-full" />
        <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-gradient-to-br from-pink/[0.22] to-violet/[0.22] px-3.5 py-2.5 ring-1 ring-pink/25">
          <p className="text-[11px] font-semibold text-blush">Nickzinha</p>
          <p className="text-sm leading-snug text-white">{text}</p>
          <p className="mt-1 text-right text-[10px] text-white/40">{time}</p>
        </div>
      </div>
    );
  if (kind === "deleted")
    return (
      <div className="ml-9 w-fit max-w-[80%] rounded-2xl rounded-bl-md bg-white/[0.04] px-3.5 py-2.5">
        <p className="text-[11px] font-semibold text-white/50">{who}</p>
        <p className="text-sm italic text-white/40">🚫 {text}</p>
      </div>
    );
  return (
    <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-white/[0.08] px-3.5 py-2.5">
      <p className="text-[11px] font-semibold text-violet-300">{who}</p>
      <p className="font-mono text-sm text-white">{text}</p>
      <p className="mt-1 text-right text-[10px] text-white/40">{time}</p>
    </div>
  );
}
