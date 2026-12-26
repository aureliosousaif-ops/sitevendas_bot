import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";

export function Section({ id, className, children }: { id?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("relative scroll-mt-20 py-20 sm:py-28", className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">{children}</div>
    </section>
  );
}

export function SectionHeading({
  title,
  description,
  align = "left",
  action,
}: {
  /** Mantido por compatibilidade; não é mais exibido (rótulo em caixa alta acima do título era ruído). */
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  action?: React.ReactNode;
}) {
  return (
    <Reveal
      className={cn(
        "mb-12 flex flex-col gap-6 sm:mb-16",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        <h2 className="text-balance text-3xl font-bold leading-[1.1] text-white sm:text-4xl lg:text-[44px]">{title}</h2>
        {description && <p className="mt-4 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>}
      </div>
      {action}
    </Reveal>
  );
}
