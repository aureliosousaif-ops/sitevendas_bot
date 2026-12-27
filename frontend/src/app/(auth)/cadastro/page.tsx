"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton, safeNext } from "@/components/forms/field";
import { GoogleButton } from "@/components/forms/google-button";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";

function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data = {
      name: String(fd.get("name") ?? "").trim(),
      email: String(fd.get("email") ?? "").trim(),
      phone: String(fd.get("phone") ?? "").trim(),
      password: String(fd.get("password") ?? ""),
    };
    const local: Record<string, string> = {};
    if (data.name.length < 2) local.name = "Informe seu nome.";
    if (!/^\S+@\S+\.\S+$/.test(data.email)) local.email = "Informe um e-mail válido.";
    if (data.password.length < 8) local.password = "A senha precisa ter pelo menos 8 caracteres.";
    if (fd.get("terms") !== "on") local.terms = "Você precisa aceitar os termos.";
    setFields(local);
    if (Object.keys(local).length) return;

    setLoading(true);
    setError(null);
    try {
      await register(data);
      router.replace(next);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fieldErrors);
        setError(Object.keys(err.fieldErrors).length ? null : err.message);
      } else setError("Não foi possível criar sua conta.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <GoogleButton
        mode="signup"
        onSuccess={() => {
          router.replace(next);
          router.refresh();
        }}
        onError={setError}
        note={
          <>
            Ao continuar com o Google, você aceita os <Link href="/termos" className="text-blush hover:underline" target="_blank">Termos de uso</Link> e a{" "}
            <Link href="/privacidade" className="text-blush hover:underline" target="_blank">Política de privacidade</Link>.
          </>
        }
      />
      <Field label="Nome completo" name="name" autoComplete="name" required error={fields.name} />
      <Field label="E-mail" name="email" type="email" autoComplete="email" required error={fields.email} />
      <Field label="WhatsApp (opcional)" name="phone" type="tel" autoComplete="tel" placeholder="(11) 90000-0000" error={fields.phone} />
      <Field label="Senha" name="password" type="password" autoComplete="new-password" required hint="Mínimo de 8 caracteres, evite senhas comuns." error={fields.password} />
      <div>
        <label className="flex items-start gap-3 text-sm text-white/70">
          <input type="checkbox" name="terms" className="mt-0.5 size-4 accent-pink" />
          <span>
            Li e aceito os <Link href="/termos" className="text-blush underline-offset-2 hover:underline" target="_blank">Termos de uso</Link> e a{" "}
            <Link href="/privacidade" className="text-blush underline-offset-2 hover:underline" target="_blank">Política de privacidade</Link>.
          </span>
        </label>
        {fields.terms && <p className="mt-1.5 text-xs text-red-300">{fields.terms}</p>}
      </div>
      <SubmitButton loading={loading} className="w-full">Criar conta</SubmitButton>
      <p className="text-center text-sm text-white/60">
        Já tem conta?{" "}
        <Link href={`/entrar${next !== "/painel" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-blush hover:text-white">Entrar</Link>
      </p>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-3xl font-bold text-white">Criar conta</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Leva menos de um minuto. A Nickzinha cuida do resto.</p>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </>
  );
}
