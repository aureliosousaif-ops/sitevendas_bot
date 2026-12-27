import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Conta", "Pedido", "Pagamento", "Confirmação"];

/** Barra de progresso do checkout em blocos HUD. No celular só a etapa atual mostra o nome, para não rolar de lado. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <div className="mt-8">
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="Etapas do checkout">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={s} aria-current={active ? "step" : undefined} className="min-w-0">
            <span
              className={cn(
                "block h-1.5 [clip-path:polygon(4px_0,100%_0,calc(100%-4px)_100%,0_100%)]",
                done ? "bg-pink/70" : active ? "bg-gradient-to-r from-pink to-violet" : "bg-white/10",
              )}
              aria-hidden
            />
            <span className={cn("mt-2.5 flex items-center gap-1.5 text-xs sm:text-sm", active ? "text-white" : done ? "text-blush" : "text-white/40")}>
              <span className="font-display font-semibold">{done ? <Check className="size-3.5" aria-label="concluída" /> : n}</span>
              <span className="sr-only truncate font-display sm:not-sr-only">{s}</span>
            </span>
          </li>
        );
      })}
    </ol>
    {/* No celular o nome de cada etapa não cabe na coluna: mostra só o da etapa atual, inteiro. */}
    <p aria-hidden className="mt-1.5 text-xs text-white/60 sm:hidden">
      Etapa {current} de 4: <span className="font-display font-semibold text-white">{STEPS[current - 1]}</span>
    </p>
    </div>
  );
}
