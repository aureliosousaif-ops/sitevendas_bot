"use client";

import Image from "next/image";
import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, PlugZap, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/dashboard/shell";
import { AsyncState, Card, btnGhost } from "@/components/dashboard/ui";
import { ResourceForm, type FieldDef } from "@/components/admin/crud";
import { Field, FormError, SubmitButton } from "@/components/forms/field";
import { MASCOT } from "@/components/brand/mascot";
import { useApi } from "@/lib/use-api";
import { api } from "@/lib/api";
import { date } from "@/lib/format";

type Settings = {
  business_name: string; legal_name: string; document: string; support_whatsapp: string; support_email: string;
  instagram_url: string; address: string; about: string; mp_public_key: string; mp_access_token_set: boolean; mp_webhook_secret_set: boolean; mp_access_token_hint: string; mp_webhook_secret_hint: string; mp_token_source: "" | "painel" | "servidor";
};

const BUSINESS: FieldDef[] = [
  { name: "business_name", label: "Nome da loja", required: true },
  { name: "legal_name", label: "Razão social" },
  { name: "document", label: "CNPJ / CPF" },
  { name: "support_whatsapp", label: "WhatsApp de suporte", hint: "Com DDI e DDD, ex.: 5511900000000" },
  { name: "support_email", label: "E-mail de suporte", type: "email" },
  { name: "instagram_url", label: "Instagram (URL)", type: "url" },
  { name: "address", label: "Endereço", full: true },
  { name: "about", label: "Sobre a loja (rodapé)", type: "textarea" },
];

export default function AdminConfig() {
  const { data, error, loading, reload, setData } = useApi<Settings>("admin/settings/");
  return (
    <>
      <PageHeader title="Configurações" description="Dados comerciais, pagamentos e identidade da loja." />
      <AsyncState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="space-y-8">
            <Card>
              <h2 className="mb-5 font-display font-semibold text-white">Informações comerciais e contato</h2>
              <ResourceForm fields={BUSINESS} initial={data} onSubmit={async (body) => { setData(await api<Settings>("admin/settings/", { method: "PATCH", body })); toast.success("Configurações salvas."); }} />
            </Card>
            <MercadoPago settings={data} onSaved={setData} />
            <Team />
            <Card>
              <h2 className="font-display font-semibold text-white">E-mail</h2>
              <p className="mt-2 text-sm text-white/60">O e-mail de suporte exibido no site é definido acima. O envio de e-mails transacionais (servidor SMTP) é configurado por variáveis de ambiente do backend — <code className="text-blush">EMAIL_HOST</code>, <code className="text-blush">EMAIL_HOST_USER</code>, <code className="text-blush">EMAIL_HOST_PASSWORD</code> — para que a senha nunca trafegue pelo painel. Veja <code>docs/BACKEND.md</code>.</p>
            </Card>
            <Card>
              <h2 className="font-display font-semibold text-white">Identidade visual</h2>
              <p className="mt-2 text-sm text-white/60">Paleta oficial e mascote Nickzinha. Para trocar as artes, substitua os arquivos em <code>frontend/public/mascot/</code> mantendo os nomes.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {[["#09090D", "Preto"], ["#8B5CF6", "Roxo"], ["#EC4899", "Rosa"], ["#F9A8D4", "Rosa claro"], ["#FFFFFF", "Branco"]].map(([hex, n]) => (
                  <div key={hex} className="flex items-center gap-2 rounded-xl border border-white/10 py-1.5 pl-1.5 pr-3 text-xs text-white/70"><span className="size-7 rounded-lg ring-1 ring-white/20" style={{ background: hex }} />{n} <span className="font-mono text-white/40">{hex}</span></div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {(["face", "avatar", "bust", "hero", "erro"] as const).map((k) => (
                  <figure key={k} className="overflow-hidden rounded-xl border border-white/10 bg-ink-3">
                    <Image src={MASCOT[k].src} width={MASCOT[k].w} height={MASCOT[k].h} alt={`Variação ${k}`} className="aspect-square w-full object-cover" />
                    <figcaption className="p-2 text-center text-[11px] text-white/50">{k}</figcaption>
                  </figure>
                ))}
              </div>
            </Card>
          </div>
        )}
      </AsyncState>
    </>
  );
}

type Member = { id: number; name: string; email: string; role: string; role_label: string; last_login: string | null };

function Team() {
  const team = useApi<Member[]>("admin/team/");
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-display font-semibold text-white"><ShieldCheck className="size-4 text-pink" /> Acesso ao painel</h2>
      <p className="mt-2 text-sm text-white/60">Somente o <strong className="text-white">proprietário</strong> e o <strong className="text-white">desenvolvedor</strong> entram no painel administrativo, inclusive nas credenciais do Mercado Pago. Para liberar ou trocar alguém, rode no servidor: <code className="text-blush">python manage.py create_admin --email … --password … --role owner|developer</code>.</p>
      <AsyncState loading={team.loading} error={team.error} onRetry={team.reload}>
        <ul className="mt-4 divide-y divide-white/5 rounded-xl border border-white/10">
          {team.data?.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="min-w-0"><span className="block font-medium text-white">{m.name}</span><span className="block truncate text-white/50">{m.email}</span></span>
              <span className="flex items-center gap-3 text-xs text-white/50">
                <span className="rounded-full border border-pink/30 bg-pink/10 px-2.5 py-0.5 font-semibold text-blush">{m.role_label}</span>
                {m.last_login ? `Último acesso ${date(m.last_login)}` : "Nunca entrou"}
              </span>
            </li>
          ))}
        </ul>
      </AsyncState>
    </Card>
  );
}

function Status({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${ok ? "text-emerald-300" : "text-white/45"}`}>{ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />}{label}: {ok ? "configurado" : "não configurado"}</span>
  );
}

function MercadoPago({ settings, onSaved }: { settings: Settings; onSaved: (s: Settings) => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; detail: string; mode?: string } | null>(null);
  const webhookUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/api/payments/webhooks/mercadopago/`;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body: Record<string, unknown> = { mp_public_key: fd.get("mp_public_key") };
    if (fd.get("mp_access_token")) body.mp_access_token = fd.get("mp_access_token");
    if (fd.get("mp_webhook_secret")) body.mp_webhook_secret = fd.get("mp_webhook_secret");
    setLoading(true); setError(null);
    try {
      onSaved(await api<Settings>("admin/settings/", { method: "PATCH", body }));
      (form.elements.namedItem("mp_access_token") as HTMLInputElement).value = "";
      (form.elements.namedItem("mp_webhook_secret") as HTMLInputElement).value = "";
      toast.success("Credenciais salvas (criptografadas).");
    } catch (err) { setError((err as Error).message); } finally { setLoading(false); }
  }

  async function clear(which: "mp_access_token" | "mp_webhook_secret") {
    if (!confirm("Remover esta credencial? Os pagamentos deixarão de funcionar até configurar novamente.")) return;
    try { onSaved(await api<Settings>("admin/settings/", { method: "PATCH", body: { [`clear_${which}`]: true } })); toast.success("Credencial removida."); }
    catch (e) { toast.error((e as Error).message); }
  }

  async function runTest() {
    setTesting(true);
    try { setTest(await api<{ ok: boolean; detail: string; mode?: string }>("admin/settings/test-mercadopago/", { method: "POST" })); }
    catch (e) { setTest({ ok: false, detail: (e as Error).message }); } finally { setTesting(false); }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display font-semibold text-white"><KeyRound className="size-4 text-pink" /> Mercado Pago</h2>
        <div className="flex flex-wrap gap-4"><Status ok={settings.mp_access_token_set} label="Access token" /><Status ok={settings.mp_webhook_secret_set} label="Assinatura do webhook" /></div>
      </div>
      <p className="mt-2 text-sm text-white/60">Cole aqui as credenciais de <strong className="text-white">produção</strong> (Mercado Pago → Suas integrações → Credenciais de produção). Elas ficam criptografadas no banco e só o final aparece abaixo, para conferir qual está salva.</p>
      {(settings.mp_access_token_hint || settings.mp_webhook_secret_hint) && (
        <dl className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-ink-2 p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-white/50">Access token salvo</dt><dd className="mt-0.5 font-mono text-white">{settings.mp_access_token_hint || "—"}{settings.mp_token_source === "servidor" && <span className="ml-2 font-sans text-xs text-white/45">(vem do .env do servidor)</span>}</dd></div>
          <div><dt className="text-white/50">Chave do webhook salva</dt><dd className="mt-0.5 font-mono text-white">{settings.mp_webhook_secret_hint || "—"}</dd></div>
        </dl>
      )}
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><FormError message={error} /></div>
        <Field label="Public key" name="mp_public_key" defaultValue={settings.mp_public_key} className="sm:col-span-2" />
        <div>
          <Field label="Access token" name="mp_access_token" type="password" autoComplete="off" placeholder={settings.mp_access_token_set ? "•••••••• (manter atual)" : "APP_USR-…"} />
          {settings.mp_access_token_set && <button type="button" onClick={() => clear("mp_access_token")} className="mt-1 text-xs text-white/45 hover:text-red-300">Remover token</button>}
        </div>
        <div>
          <Field label="Chave secreta do webhook" name="mp_webhook_secret" type="password" autoComplete="off" placeholder={settings.mp_webhook_secret_set ? "•••••••• (manter atual)" : "Assinatura secreta"} />
          {settings.mp_webhook_secret_set && <button type="button" onClick={() => clear("mp_webhook_secret")} className="mt-1 text-xs text-white/45 hover:text-red-300">Remover chave</button>}
        </div>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <SubmitButton loading={loading}>Salvar credenciais</SubmitButton>
          <button type="button" onClick={runTest} disabled={testing || !settings.mp_access_token_set} className={btnGhost}>{testing ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />} Testar conexão</button>
        </div>
      </form>
      {test && <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${test.ok ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100" : "border-red-400/30 bg-red-500/10 text-red-200"}`}>{test.detail}{test.mode === "teste" && " Atenção: esta é uma conta de teste — pagamentos reais não serão recebidos."}</p>}
      <div className="mt-6 rounded-xl border border-white/10 bg-ink-2 p-4 text-sm text-white/65">
        <p className="font-medium text-white">URL de notificação (webhook)</p>
        <p className="mt-1">Cadastre em Suas integrações → Webhooks, evento <strong>Pagamentos</strong>. Precisa ser HTTPS público (a URL do backend definida em <code>PUBLIC_API_URL</code>):</p>
        <code className="mt-2 block break-all rounded-lg bg-black/40 p-2 text-xs text-blush">{webhookUrl}</code>
      </div>
    </Card>
  );
}
