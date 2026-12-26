"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function FaqList({ items }: { items: { id: number | string; question: string; answer: string }[] }) {
  const [open, setOpen] = useState<number | string | null>(items[0]?.id ?? null);
  const base = useId();
  return (
    <div className="divide-y divide-white/[0.07] rounded-3xl border border-white/[0.07] bg-white/[0.015]">
      {items.map((f) => {
        const isOpen = open === f.id;
        const pid = `${base}-${f.id}`;
        return (
          <div key={f.id}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={pid}
                onClick={() => setOpen(isOpen ? null : f.id)}
                className="flex w-full items-center justify-between gap-6 px-6 py-5 text-left font-medium text-white transition-colors hover:text-blush focus-visible:outline-2 sm:px-8"
              >
                <span>{f.question}</span>
                <Plus className={cn("size-5 shrink-0 text-pink transition-transform duration-300", isOpen && "rotate-45")} aria-hidden />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={pid}
                  role="region"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <p className="whitespace-pre-line px-6 pb-6 text-sm leading-relaxed text-muted-foreground sm:px-8">{f.answer}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
