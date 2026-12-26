/**
 * Mascote oficial Nickzinha. Todas as variações são recortes da arte oficial (o arquivo original
 * foi removido do repositório) — nunca substituir por outra personagem.
 */
export const MASCOT = {
  hero: { src: "/mascot/nickzinha-hero-v5.webp", w: 900, h: 990 },
  /** Recorte limpo, sem moldura nem cartões: base da intro e das artes compostas. */
  character: { src: "/mascot/nickzinha-hero-v3.webp", w: 900, h: 990 },
  bust: { src: "/mascot/nickzinha-bust-v4.webp", w: 540, h: 594 },
  face: { src: "/mascot/nickzinha-face-v4.webp", w: 400, h: 400 },
  avatar: { src: "/mascot/nickzinha-avatar-v4.webp", w: 256, h: 256 },
  erro: { src: "/art/erro.webp", w: 1600, h: 900 },
} as const;
