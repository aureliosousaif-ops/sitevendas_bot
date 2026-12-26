"use client";

import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";

/**
 * Antes animava cada seção ao rolar; agora é só um contêiner. O movimento da página fica concentrado
 * na abertura e na conversa do hero. Mantém a mesma API para não mexer em quem usa.
 */
export function Reveal({ delay: _delay, y: _y, ...props }: HTMLMotionProps<"div"> & { delay?: number; y?: number }) {
  void _delay;
  void _y;
  return <motion.div {...props} />;
}

/** Card com leve elevação no hover/tap. */
export function HoverCard(props: HTMLMotionProps<"div">) {
  const reduce = useReducedMotion();
  return <motion.div whileHover={reduce ? undefined : { y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} {...props} />;
}
