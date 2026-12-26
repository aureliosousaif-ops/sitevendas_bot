"use client";

import { useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AsyncState, Pager, Table, Td, btnGhost, btnPrimary } from "@/components/dashboard/ui";
import { Field, FormError, SelectField, SubmitButton, TextArea } from "@/components/forms/field";
import { api, ApiError, qs } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Paginated } from "@/lib/types";

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "decimal" | "select" | "checkbox" | "list" | "datetime" | "email" | "url" | "password";
  options?: { value: string | number; label: string }[];
  required?: boolean;
  hint?: string;
  full?: boolean;
  defaultValue?: unknown;
};

export type ColumnDef<T> = { label: string; render: (row: T) => React.ReactNode; className?: string };

type Row = { id: number | string } & Record<string, unknown>;

function toInput(f: FieldDef, v: unknown): string {
  if (v === null || v === undefined) return "";
  if (f.type === "list") return Array.isArray(v) ? v.join("\n") : String(v);
  if (f.type === "datetime") return typeof v === "string" ? v.slice(0, 16) : "";
  return String(v);
}

function fromForm(fields: FieldDef[], fd: FormData) {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = fd.get(f.name);
    if (f.type === "password") { if (raw) body[f.name] = String(raw); }
    else if (f.type === "checkbox") body[f.name] = raw === "on";
    else if (f.type === "list") body[f.name] = String(raw ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    else if (f.type === "decimal") { if (raw !== null && raw !== "") body[f.name] = String(raw); }
    else if (f.type === "number") body[f.name] = raw === "" || raw === null ? null : Number(raw);
    else if (f.type === "datetime") body[f.name] = raw ? new Date(String(raw)).toISOString() : null;
    else if (f.type === "select" && raw !== null && /^\d+$/.test(String(raw)) && f.options?.some((o) => typeof o.value === "number")) body[f.name] = raw === "" ? null : Number(raw);
    else body[f.name] = raw === null ? "" : String(raw);
  }
  return body;
}

export function ResourceForm({
  fields,
  initial,
  onSubmit,
  submitLabel = "Salvar",
  onCancel,
}: {
  fields: FieldDef[];
  initial?: Record<string, unknown> | null;
  onSubmit: (body: Record<string, unknown>) => Promise<void>;
  submitLabel?: string;
  onCancel?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setErrs({});
    try {
      await onSubmit(fromForm(fields, new FormData(e.currentTarget)));
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = err.fieldErrors;
        const unknown = Object.keys(fe).filter((k) => !fields.some((f) => f.name === k));
        setErrs(fe);
        setError(Object.keys(fe).length && !unknown.length ? null : unknown.length ? `${unknown[0]}: ${fe[unknown[0]]}` : err.message);
      } else setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2"><FormError message={error} /></div>
      {fields.map((f) => {
        const val = initial ? initial[f.name] : f.defaultValue;
        const cls = f.full || f.type === "textarea" || f.type === "list" ? "sm:col-span-2" : "";
        if (f.type === "checkbox")
          return (
            <label key={f.name} className={`flex h-12 items-center gap-3 self-end text-sm text-white/80 ${cls}`}>
              <input type="checkbox" name={f.name} defaultChecked={Boolean(val ?? f.defaultValue)} className="size-4 accent-pink" /> {f.label}
            </label>
          );
        if (f.type === "textarea" || f.type === "list")
          return <TextArea key={f.name} name={f.name} label={f.label} required={f.required} defaultValue={toInput(f, val)} hint={f.type === "list" ? f.hint ?? "Um item por linha." : f.hint} error={errs[f.name]} className={cls} rows={f.type === "list" ? 5 : 4} />;
        if (f.type === "select")
          return (
            <SelectField key={f.name} name={f.name} label={f.label} defaultValue={toInput(f, val)} error={errs[f.name]} className={cls} required={f.required}>
              {!f.required && <option value="">—</option>}
              {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </SelectField>
          );
        return (
          <Field
            key={f.name}
            name={f.name}
            label={f.label}
            required={f.required}
            type={f.type === "decimal" ? "number" : f.type === "datetime" ? "datetime-local" : f.type ?? "text"}
            step={f.type === "decimal" ? "0.01" : undefined}
            min={f.type === "decimal" || f.type === "number" ? 0 : undefined}
            defaultValue={f.type === "password" ? undefined : toInput(f, val)}
            autoComplete={f.type === "password" ? "new-password" : undefined}
            hint={f.hint}
            error={errs[f.name]}
            className={cls}
          />
        );
      })}
      <div className="flex gap-3 sm:col-span-2">
        <SubmitButton loading={loading}>{submitLabel}</SubmitButton>
        {onCancel && <button type="button" onClick={onCancel} className={btnGhost}>Cancelar</button>}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-label="Fechar" />
      <div className="relative max-h-[92svh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-ink-2 p-6 sm:rounded-3xl sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="inline-flex size-10 items-center justify-center rounded-xl text-white/60 hover:bg-white/5 hover:text-white" aria-label="Fechar"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Gerenciador genérico: lista paginada + busca + criar/editar/excluir via /api/admin/<endpoint>/ */
export function CrudManager<T extends Row>({
  endpoint,
  columns,
  fields,
  title,
  searchable = false,
  extraQuery = {},
  defaults = {},
  canCreate = true,
  canDelete = true,
  pageSize,
}: {
  endpoint: string;
  columns: ColumnDef<T>[];
  fields: FieldDef[];
  title: string;
  searchable?: boolean;
  extraQuery?: Record<string, string | number>;
  defaults?: Record<string, unknown>;
  canCreate?: boolean;
  canDelete?: boolean;
  pageSize?: number;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const { data, error, loading, reload } = useApi<Paginated<T>>(`admin/${endpoint}/${qs({ page, search, page_size: pageSize, ...extraQuery })}`);

  async function save(body: Record<string, unknown>) {
    const payload = { ...defaults, ...body };
    if (editing === "new") await api(`admin/${endpoint}/`, { method: "POST", body: payload });
    else if (editing) await api(`admin/${endpoint}/${editing.id}/`, { method: "PATCH", body: payload });
    toast.success("Salvo com sucesso.");
    setEditing(null);
    await reload();
  }

  async function remove(row: T) {
    if (!confirm("Excluir este registro? Essa ação não pode ser desfeita.")) return;
    try {
      await api(`admin/${endpoint}/${row.id}/`, { method: "DELETE" });
      toast.success("Excluído.");
      await reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {searchable ? (
          <label className="relative sm:w-80">
            <span className="sr-only">Buscar</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar…" className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-sm text-white focus:border-pink/60 focus:outline-none" />
          </label>
        ) : <span />}
        {canCreate && <button onClick={() => setEditing("new")} className={btnPrimary}><Plus className="size-4" /> Adicionar</button>}
      </div>
      <AsyncState loading={loading} error={error} onRetry={reload} empty={data?.count === 0} emptyTitle={`Nenhum registro em ${title.toLowerCase()}.`}>
        <Table head={[...columns.map((c) => c.label), ""]}>
          {data?.results.map((row) => (
            <tr key={row.id}>
              {columns.map((c) => <Td key={c.label} className={c.className}>{c.render(row)}</Td>)}
              <Td className="w-24 text-right">
                <div className="flex justify-end gap-1">
                  <button onClick={() => setEditing(row)} className="inline-flex size-9 items-center justify-center rounded-lg text-white/60 hover:bg-white/5 hover:text-white" aria-label="Editar"><Pencil className="size-4" /></button>
                  {canDelete && <button onClick={() => remove(row)} className="inline-flex size-9 items-center justify-center rounded-lg text-white/60 hover:bg-red-500/10 hover:text-red-300" aria-label="Excluir"><Trash2 className="size-4" /></button>}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={page} count={data.count} pageSize={pageSize} onPage={setPage} />}
      </AsyncState>
      {editing && (
        <Modal title={editing === "new" ? `Adicionar — ${title}` : `Editar — ${title}`} onClose={() => setEditing(null)}>
          <ResourceForm fields={fields} initial={editing === "new" ? null : editing} onSubmit={save} onCancel={() => setEditing(null)} />
        </Modal>
      )}
    </div>
  );
}

export const yesNo = (v: unknown) => (v ? <span className="text-emerald-300">Sim</span> : <span className="text-white/40">Não</span>);
