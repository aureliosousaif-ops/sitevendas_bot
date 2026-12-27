"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton, safeNext } from "@/components/forms/field";
import { GoogleButton } from "@/components/forms/google-button";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function done(u: { can_access_admin: boolean }) {
    router.replace(u.can_access_admin && next === "/painel" ? "/admin" : next);
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    try {
      done(await login(String(fd.get("email")), String(fd.get("password"))));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível entrar.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormError message={error} />
      <GoogleButton mode="signin" onSuccess={done} onError={setError} />
      <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" required />
      <div className="-mt-2 text-right">
        <Link href="/esqueci-senha" className="text-sm text-blush hover:text-white">Esqueci minha senha</Link>
      </div>
      <SubmitButton loading={loading} className="w-full">Entrar</SubmitButton>
      <p className="text-center text-sm text-white/60">
        Ainda não tem conta?{" "}
        <Link href={`/cadastro${next !== "/painel" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-blush hover:text-white">Criar conta</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <>
      <h1 className="text-3xl font-bold text-white">Entrar</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Que bom te ver de novo! Acesse sua conta para continuar.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
