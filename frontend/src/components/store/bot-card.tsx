import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { HoverCard } from "@/components/motion/reveal";
import { MASCOT } from "@/components/brand/mascot-assets";
import { botImage } from "@/components/brand/art-assets";
import { money } from "@/lib/format";
import type { BotListItem } from "@/lib/types";

export function BotCard({ bot }: { bot: BotListItem }) {
  const img = botImage(bot);
  return (
    <HoverCard className="h-full">
      <Link
        href={`/bots/${bot.slug}`}
        className="glow-border group flex h-full flex-col overflow-hidden rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-4"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-violet/30 via-ink-3 to-pink/25">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element -- mídia do backend ou capa da marca
            <img src={img} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
          ) : (
            // Sem imagem cadastrada: usa a mascote como capa padrão da marca
            <span className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_45%,rgba(236,72,153,0.28),transparent_60%)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MASCOT.avatar.src} alt="" loading="lazy" className="size-[46%] max-h-36 max-w-36 rounded-full shadow-[0_0_40px_-6px] shadow-pink/70 transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none" />
            </span>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-transparent" />
          <div className="absolute left-4 top-4 flex gap-2">
            {bot.category && <span className="rounded-full border border-white/10 bg-ink/70 px-3 py-1 text-[11px] font-medium text-white/80 backdrop-blur">{bot.category.name}</span>}
            {bot.is_featured && <span className="rounded-full bg-pink px-3 py-1 text-[11px] font-semibold text-white">Destaque</span>}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-white">{bot.name}</h3>
            <ArrowUpRight className="size-5 shrink-0 text-white/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-pink" aria-hidden />
          </div>
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{bot.tagline}</p>
          {bot.features.length > 0 && (
            <ul className="mt-5 space-y-2">
              {bot.features.slice(0, 3).map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-white/75">
                  <Check className="mt-0.5 size-4 shrink-0 text-pink" aria-hidden /> <span className="line-clamp-1">{f}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto flex items-end justify-between pt-6">
            <div>
              <p className="text-[11px] text-white/40">{bot.plans_count > 1 ? "A partir de" : "Preço"}</p>
              <p className="font-display text-xl font-bold text-white">{bot.starting_price ? money(bot.starting_price) : "Consulte"}</p>
            </div>
            <span className="text-xs font-medium text-blush">Ver detalhes</span>
          </div>
        </div>
      </Link>
    </HoverCard>
  );
}
