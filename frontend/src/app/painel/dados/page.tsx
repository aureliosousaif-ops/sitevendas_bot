"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { Card } from "@/components/dashboard/ui";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { useAuth } from "@/components/providers/auth-provider";
import { api, ApiError } from "@/lib/api";
import { date } from "@/lib/format";
import type { User } from "@/lib/types";

export default function Dados() {
  const { user, setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  if (!user) return null;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true); setError(null); setFields({});
    try {
      const u = await api<User>("auth/me/", { method: "PATCH", body: { name: fd.get("name"), phone: fd.get("phone") } });
      setUser(u);
      toast.success("Dados atualizados.");
    } catch (err) {
      if (err instanceof ApiError) { setFields(err.fieldErrors); setError(Object.keys(err.fieldErrors).length ? null : err.message); }
    } finally { setLoading(false); }
  }

  return (
    <>
      <PageHeader title="Dados pessoais" description={`Cliente desde ${date(user.date_joined)}.`} />
      <Card className="max-w-xl">
        <form onSubmit={submit} className="space-y-5">
          <FormError message={error} />
          <Field label="Nome completo" name="name" defaultValue={user.name} required error={fields.name} autoComplete="name" />
          <Field label="E-mail" value={user.email} disabled hint="Para alterar o e-mail, fale com o suporte." readOnly />
          <Field label="WhatsApp" name="phone" type="tel" defaultValue={user.phone} error={fields.phone} autoComplete="tel" />
          <SubmitButton loading={loading}>Salvar alterações</SubmitButton>
        </form>
      </Card>
    </>
  );
}
