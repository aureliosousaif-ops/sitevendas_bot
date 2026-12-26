"use client";

import { forwardRef, useId } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const inputBase =
  "w-full rounded-xl border bg-white/[0.03] px-4 text-sm text-white placeholder:text-white/30 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, className, id, ...props }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-medium text-white/80">{label}</label>
      <input
        ref={ref}
        id={fid}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${fid}-err` : hint ? `${fid}-hint` : undefined}
        className={cn(inputBase, "h-12", error ? "border-red-400/70 focus:ring-red-400/25" : "border-white/10 focus:border-pink/60 focus:ring-pink/25")}
        {...props}
      />
      {error ? (
        <p id={`${fid}-err`} className="mt-1.5 text-xs text-red-300">{error}</p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="mt-1.5 text-xs text-white/45">{hint}</p>
      ) : null}
    </div>
  );
});

type AreaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string };

export function TextArea({ label, error, hint, className, id, ...props }: AreaProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-medium text-white/80">{label}</label>
      <textarea
        id={fid}
        aria-invalid={Boolean(error) || undefined}
        className={cn(inputBase, "min-h-28 py-3", error ? "border-red-400/70 focus:ring-red-400/25" : "border-white/10 focus:border-pink/60 focus:ring-pink/25")}
        {...props}
      />
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : hint ? <p className="mt-1.5 text-xs text-white/45">{hint}</p> : null}
    </div>
  );
}

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string };

export function SelectField({ label, error, className, id, children, ...props }: SelectProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-sm font-medium text-white/80">{label}</label>
      <select id={fid} className={cn(inputBase, "h-12 bg-ink-2", error ? "border-red-400/70" : "border-white/10 focus:border-pink/60 focus:ring-pink/25")} {...props}>
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-300">{error}</p>}
    </div>
  );
}

export function SubmitButton({ loading, children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      type="submit"
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
      className={cn("btn-neon inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60", className)}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {message}
    </div>
  );
}

/** Aceita só caminhos internos para evitar open redirect via ?next= */
export function safeNext(next: string | null | undefined, fallback = "/painel") {
  // Bloqueia "//host", "/\\host" e caracteres de controle (ex.: "/%09/host" vira "//host" no parser de URL).
  if (!next || !next.startsWith("/") || /[\u0000-\u001f\\]/.test(next) || next.startsWith("//")) return fallback;
  try {
    if (new URL(next, "http://x.local").host !== "x.local") return fallback;
  } catch {
    return fallback;
  }
  return next;
}
