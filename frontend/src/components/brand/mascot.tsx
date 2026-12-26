"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export { MASCOT } from "./mascot-assets";
import { MASCOT } from "./mascot-assets";

type Variant = keyof typeof MASCOT;

export function Mascot({
  variant = "bust",
  className,
  float = false,
  priority = false,
  sizes,
  alt = "Nickzinha, mascote da Nickzinha Bot",
}: {
  variant?: Variant;
  className?: string;
  float?: boolean;
  priority?: boolean;
  sizes?: string;
  alt?: string;
}) {
  const reduce = useReducedMotion();
  const m = MASCOT[variant];
  const img = (
    <Image src={m.src} width={m.w} height={m.h} alt={alt} priority={priority} sizes={sizes} className="h-auto w-full select-none" draggable={false} />
  );
  if (!float || reduce) return <div className={className}>{img}</div>;
  return (
    <motion.div
      className={className}
      animate={{ y: [0, -10, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
    >
      {img}
    </motion.div>
  );
}

/** Avatar redondo com anel neon, usado em mensagens da Nickzinha (boas-vindas, vazios, suporte). */
/** Retrato da Nickzinha na moldura HUD (cantos cortados, mira e linhas de varredura), igual ao da página inicial. */
export function MascotFrame({
  variant = "bust",
  className,
  sizes,
  priority,
  children,
}: {
  variant?: "hero" | "bust";
  className?: string;
  sizes?: string;
  priority?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("reticle", className)}>
      <div className="hud hud-hot [--cut:24px]">
        <div className="hud-in scanlines relative overflow-hidden">
          <Mascot variant={variant} sizes={sizes} priority={priority} alt="" />
          {children}
        </div>
      </div>
    </div>
  );
}

export function MascotAvatar({ size = 48, className }: { size?: number; className?: string }) {
  return (
    // O anel neon já faz parte da arte (mesmo estilo da logo)
    <span className={cn("relative inline-block shrink-0 rounded-full shadow-[0_0_18px_-4px] shadow-pink/60", className)} style={{ width: size, height: size }}>
      <Image src={MASCOT.avatar.src} width={size} height={size} alt="" className="size-full rounded-full" />
    </span>
  );
}

/** Balão de fala da Nickzinha — dá personalidade a estados vazios, sucesso e erros. */
export function MascotMessage({
  title,
  children,
  action,
  className,
  size = "md",
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className={cn("flex items-start gap-4", size === "md" ? "py-6" : "py-3", className)}>
      <MascotAvatar size={size === "md" ? 64 : 44} />
      <div className="glow-border relative min-w-0 flex-1 rounded-2xl rounded-tl-sm px-5 py-4">
        <p className="font-display text-base font-semibold text-white">{title}</p>
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
        {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}

/** Carregamento com a mascote pulsando (estado de loading da marca). */
export function MascotLoader({ label = "Carregando…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-4 py-16">
      <span className="relative">
        <span className="absolute inset-0 animate-ping rounded-full bg-pink/30 motion-reduce:animate-none" />
        <MascotAvatar size={72} />
      </span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
