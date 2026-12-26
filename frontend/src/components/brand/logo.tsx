import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** Símbolo: a própria Nickzinha (recorte da arte oficial) com anel nas cores da marca. */
export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return <Image src="/brand/nickzinha-logo-v4.webp" alt="" width={size} height={size} className={cn("shrink-0", className)} priority />;
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4", className)} aria-label="Nickzinha Bot — início">
      <LogoMark size={38} className="transition-transform duration-300 group-hover:-rotate-6 motion-reduce:transition-none" />
      <span className="flex flex-col leading-none">
        <span className="whitespace-nowrap font-display text-[15px] font-bold tracking-tight text-white">NICKZINHA</span>
        <span className="mt-1 text-[11px] font-medium text-blush/90">bot para grupos</span>
      </span>
    </Link>
  );
}
