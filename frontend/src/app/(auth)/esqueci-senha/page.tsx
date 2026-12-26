"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { MascotMessage } from "@/components/brand/mascot";
import { api } from "@/lib/api";

export default function EsqueciSenha() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Informe um e-mail válido.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ detail: string }>("auth/password-reset/", { method: "POST", body: { email } });
      setSent(r.detail);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold text-white">Esqueci minha senha</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Informe o e-mail da sua conta e a Nickzinha envia um link para você criar uma nova senha.</p>
      {sent ? (
        <MascotMessage title="Confira sua caixa de entrada" action={<Link href="/entrar" className="text-sm font-semibold text-blush hover:text-white">Voltar para o login</Link>}>
          <span className="flex items-start gap-2"><MailCheck className="mt-0.5 size-4 shrink-0 text-pink" aria-hidden />{sent} O link vale por 1 hora. Veja também a pasta de spam.</span>
        </MascotMessage>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <FormError message={error} />
          <Field label="E-mail" name="email" type="email" autoComplete="email" required />
          <SubmitButton loading={loading} className="w-full">Enviar link de redefinição</SubmitButton>
          <p className="text-center text-sm text-white/60">
            Lembrou a senha? <Link href="/entrar" className="font-semibold text-blush hover:text-white">Entrar</Link>
          </p>
        </form>
      )}
    </>
  );
}
