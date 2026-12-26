"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { MascotLoader, MascotMessage } from "@/components/brand/mascot";
import { api, ApiError } from "@/lib/api";

function ResetForm() {
  const sp = useSearchParams();
  const uid = sp.get("uid") ?? "";
  const token = sp.get("token") ?? "";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  if (!uid || !token)
    return (
      <MascotMessage title="Link incompleto." action={<Link href="/esqueci-senha" className="text-sm font-semibold text-blush hover:text-white">Pedir um novo link</Link>}>
        Abra o link exatamente como chegou no e-mail ou solicite outro.
      </MascotMessage>
    );

  if (done)
    return (
      <MascotMessage title="Senha redefinida!" action={<Link href="/entrar" className="btn-neon inline-flex h-11 items-center rounded-xl px-5 text-sm font-semibold text-white">Entrar com a nova senha</Link>}>
        Por segurança, as sessões abertas em outros dispositivos foram encerradas.
      </MascotMessage>
    );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("new_password") ?? "");
    if (password.length < 8) return setFields({ new_password: "A senha precisa ter pelo menos 8 caracteres." });
    if (password !== fd.get("confirm")) return setFields({ confirm: "As senhas não conferem." });
    setLoading(true);
    setError(null);
    setFields({});
    try {
      await api("auth/password-reset/confirm/", { method: "POST", body: { uid, token, new_password: password } });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setFields(err.fieldErrors);
      else setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={error} />
      {error && <Link href="/esqueci-senha" className="inline-block text-sm font-semibold text-blush hover:text-white">Pedir um novo link</Link>}
      <Field label="Nova senha" name="new_password" type="password" autoComplete="new-password" required hint="Mínimo de 8 caracteres, evite senhas comuns." error={fields.new_password} />
      <Field label="Confirmar nova senha" name="confirm" type="password" autoComplete="new-password" required error={fields.confirm} />
      <SubmitButton loading={loading} className="w-full">Salvar nova senha</SubmitButton>
    </form>
  );
}

export default function RedefinirSenha() {
  return (
    <>
      <h1 className="text-3xl font-bold text-white">Criar nova senha</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Escolha uma senha forte que você ainda não usou aqui.</p>
      <Suspense fallback={<MascotLoader />}>
        <ResetForm />
      </Suspense>
    </>
  );
}
