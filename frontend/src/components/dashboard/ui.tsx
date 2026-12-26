"use client";

import { cn } from "@/lib/utils";
import { MascotLoader, MascotMessage } from "@/components/brand/mascot";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("glow-border rounded-2xl p-6", className)}>{children}</div>;
}

export function StatCard({ label, value, hint, icon: I }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-xs text-white/45">{label}</p>
        {I && <I className="size-4 text-pink" />}
      </div>
      <p className="mt-3 font-display text-2xl font-bold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/45">{hint}</p>}
    </Card>
  );
}

const TONES: Record<string, string> = {
  green: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  yellow: "border-amber-400/30 bg-amber-500/10 text-amber-100",
  red: "border-red-400/30 bg-red-500/10 text-red-200",
  pink: "border-pink/30 bg-pink/10 text-blush",
  gray: "border-white/10 bg-white/5 text-white/60",
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  paid: "green", approved: "green", active: "green", answered: "green",
  pending: "yellow", awaiting_payment: "yellow", in_process: "yellow", pending_activation: "pink", open: "yellow",
  rejected: "red", cancelled: "gray", expired: "gray", refunded: "gray", partially_refunded: "gray", charged_back: "red", suspended: "red", closed: "gray",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", TONES[STATUS_TONE[status] ?? "gray"])}>
      {label ?? status}
    </span>
  );
}

/** Renderiza estados de carregando/erro/vazio de forma consistente, com a mascote. */
export function AsyncState({
  loading,
  error,
  empty,
  emptyTitle = "Nada por aqui ainda.",
  emptyText,
  emptyAction,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyText?: string;
  emptyAction?: React.ReactNode;
  onRetry?: () => void;
  children: React.ReactNode;
}) {
  if (loading) return <MascotLoader />;
  if (error)
    return (
      <MascotMessage title="Ops, algo deu errado." action={onRetry && <button onClick={onRetry} className="text-sm font-semibold text-blush hover:text-white">Tentar novamente</button>}>
        {error}
      </MascotMessage>
    );
  if (empty) return <MascotMessage title={emptyTitle} action={emptyAction}>{emptyText}</MascotMessage>;
  return <>{children}</>;
}

export function Table({ head, children, className }: { head: React.ReactNode[]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-2xl border border-white/[0.07]", className)}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-white/[0.07] bg-white/[0.02] text-xs text-white/45">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05] text-white/80">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-middle", className)}>{children}</td>;
}

export function Pager({ page, count, pageSize = 12, onPage }: { page: number; count: number; pageSize?: number; onPage: (p: number) => void }) {
  const total = Math.max(1, Math.ceil(count / pageSize));
  if (total <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-white/10 px-3 py-1.5 text-white disabled:opacity-40">Anterior</button>
      <span className="text-white/55">{page} / {total}</span>
      <button disabled={page >= total} onClick={() => onPage(page + 1)} className="rounded-lg border border-white/10 px-3 py-1.5 text-white disabled:opacity-40">Próxima</button>
    </div>
  );
}

export const btnPrimary = "btn-neon inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60";
export const btnGhost = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/12 px-4 text-sm text-white hover:bg-white/5 disabled:opacity-50";
