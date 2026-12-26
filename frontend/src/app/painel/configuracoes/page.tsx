"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { Card, btnGhost } from "@/components/dashboard/ui";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { useAuth } from "@/components/providers/auth-provider";
import { api, ApiError } from "@/lib/api";

export default function Configuracoes() {
  const { logout } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    if (fd.get("new_password") !== fd.get("confirm")) { setFields({ confirm: "As senhas não conferem." }); return; }
    setLoading(true); setError(null); setFields({});
    try {
      await api("auth/change-password/", { method: "POST", body: { current_password: fd.get("current_password"), new_password: fd.get("new_password") } });
      form.reset();
      toast.success("Senha alterada com sucesso.");
    } catch (err) {
      if (err instanceof ApiError) { setFields(err.fieldErrors); setError(Object.keys(err.fieldErrors).length ? null : err.message); }
    } finally { setLoading(false); }
  }

  return (
    <>
      <PageHeader title="Configurações" description="Segurança da sua conta." />
      <div className="grid max-w-xl gap-6">
        <Card>
          <h2 className="mb-5 font-display font-semibold text-white">Alterar senha</h2>
          <form onSubmit={submit} className="space-y-5">
            <FormError message={error} />
            <Field label="Senha atual" name="current_password" type="password" autoComplete="current-password" required error={fields.current_password} />
            <Field label="Nova senha" name="new_password" type="password" autoComplete="new-password" required minLength={8} error={fields.new_password} />
            <Field label="Confirmar nova senha" name="confirm" type="password" autoComplete="new-password" required error={fields.confirm} />
            <SubmitButton loading={loading}>Alterar senha</SubmitButton>
          </form>
        </Card>
        <Card>
          <h2 className="font-display font-semibold text-white">Sessão</h2>
          <p className="mt-1 text-sm text-white/55">Encerre o acesso neste dispositivo.</p>
          <button onClick={async () => { await logout(); router.replace("/"); }} className={`${btnGhost} mt-4`}><LogOut className="size-4" /> Sair da conta</button>
        </Card>
      </div>
    </>
  );
}
