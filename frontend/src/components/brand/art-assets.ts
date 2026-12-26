import { media } from "@/lib/format";

/**
 * Artes da marca (public/art), compostas com a mascote oficial. Fontes editáveis e o
 * script de renderização ficam fora do repositório; ao mudar uma arte, troque o arquivo aqui.
 */
export const ART = {
  ogHome: { src: "/art/og-home.jpg", w: 1200, h: 630 },
  introEmblem: { src: "/art/intro-emblem.webp", w: 512, h: 512 },
} as const;

/** Capa própria por bot (16:10). Bot novo sem capa cai na imagem cadastrada ou na mascote. */
const BOT_COVERS: Record<string, { webp: string; jpg: string }> = {
  "nickzinha-bot": { webp: "/art/cover-nickzinha-bot.webp", jpg: "/art/cover-nickzinha-bot.jpg" },
  "comandos-vip": { webp: "/art/cover-comandos-vip.webp", jpg: "/art/cover-comandos-vip.jpg" },
};

/** Imagem do bot para a vitrine: a enviada no admin tem prioridade; depois a capa da marca. */
export function botImage(bot: { slug: string; image: string | null }): string | null {
  return media(bot.image) ?? BOT_COVERS[bot.slug]?.webp ?? null;
}

/** Versão JPEG para prévias de link (WhatsApp e redes nem sempre leem WebP). */
export function botShareImage(bot: { slug: string; image: string | null }): string {
  return media(bot.image) ?? BOT_COVERS[bot.slug]?.jpg ?? ART.ogHome.src;
}
