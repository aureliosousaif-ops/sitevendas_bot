"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MessageCircleQuestion, Send, X } from "lucide-react";
import { MASCOT } from "@/components/brand/mascot-assets";
import { whatsappLink } from "@/lib/format";
import type { SiteFAQ } from "@/lib/types";

/**
 * Chat de dúvidas que responde só com as perguntas frequentes cadastradas no painel.
 * A busca roda no navegador (palavras-chave, sem IA e sem servidor extra). Sem resposta, oferece o WhatsApp do suporte.
 */

const STOP = new Set(
  "a o as os um uma uns umas de do da dos das no na nos nas em por para pra pro com sem e ou que se eu voce vc meu minha seu sua ele ela isso esse essa este esta como qual quais quando onde porque pq tem ter ser sao e foi vai ja mais muito pode posso consigo preciso quero fazer faz ao aos".split(" "),
);

/** Radical simples para português: "pagamento", "pagar" e "pago" viram "pag"; "ativação" e "ativar" viram "ativ". */
function stem(w: string): string {
  if (/^(preco|valor|cust|mensalidade)/.test(w)) return "custa"; // sinônimos de preço
  for (const root of ["adm", "pag", "ativ", "senh", "cancel", "renov", "reembol", "assin", "grup", "praz", "cart", "plan"]) if (w.startsWith(root)) return root;
  return w.slice(0, 5);
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(stem);
}

function bestMatch(query: string, faqs: SiteFAQ[]): SiteFAQ | null {
  const q = new Set(tokens(query));
  if (q.size === 0) return null;
  let best: SiteFAQ | null = null;
  let bestScore = 0;
  for (const f of faqs) {
    const inQ = new Set(tokens(f.question));
    const inA = new Set(tokens(f.answer));
    let score = 0;
    let hitsQ = 0;
    for (const t of q) {
      if (inQ.has(t)) hitsQ++;
      score += inQ.has(t) ? 3 : inA.has(t) ? 1 : 0;
    }
    // Desempate (vale menos de 1 ponto): a pergunta cadastrada mais curta e mais parecida com a da pessoa.
    if (score > 0) score += hitsQ / Math.max(inQ.size, 1);
    if (score > bestScore) [best, bestScore] = [f, score];
  }
  return bestScore >= 2 ? best : null;
}

type Msg = { from: "bot" | "user"; text: string; miss?: boolean };

export function FaqChat({ faqs, supportWhatsapp }: { faqs: SiteFAQ[]; supportWhatsapp?: string }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: "bot", text: "Oi! Eu sou a Nickzinha. Pergunte sobre planos, pagamento ou ativação, ou toque numa dúvida abaixo." },
  ]);
  const [asked, setAsked] = useState<number[]>([]);
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wa = supportWhatsapp ? whatsappLink(supportWhatsapp, "Olá! Tenho uma dúvida sobre a Nickzinha Bot.") : null;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight; // rola só a lista, nunca a página
  }, [msgs]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function ask(question: string, faq?: SiteFAQ) {
    const text = question.trim();
    if (!text) return;
    const hit = faq ?? bestMatch(text, faqs);
    if (hit) setAsked((a) => (a.includes(hit.id) ? a : [...a, hit.id]));
    setMsgs((m) => [
      ...m,
      { from: "user", text },
      hit
        ? { from: "bot", text: hit.answer }
        : { from: "bot", text: "Não encontrei essa resposta nas perguntas frequentes. Tente com outras palavras ou fale com o suporte.", miss: true },
    ]);
    setInput("");
  }

  if (faqs.length === 0 && !wa) return null;
  // Sugestões: as dúvidas que a pessoa ainda não viu (6 na abertura, 3 depois de cada resposta).
  const suggestions = faqs.filter((f) => !asked.includes(f.id)).slice(0, msgs.length === 1 ? 6 : 3);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <section
          role="dialog"
          aria-label="Tire suas dúvidas com a Nickzinha"
          className="hud hud-hot h-[min(calc(100svh-7rem),520px)] w-[min(92vw,380px)]"
        >
          <div className="hud-in flex flex-col">
            <header className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
              <Image src={MASCOT.avatar.src} width={36} height={36} alt="" className="size-9 rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold text-white">Dúvidas</p>
                <p className="text-xs text-white/50">Respostas das perguntas frequentes</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="flex size-11 items-center justify-center text-white/60 hover:text-white" aria-label="Fechar chat">
                <X className="size-5" />
              </button>
            </header>

            <ol ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
              {msgs.map((m, i) => (
                <li key={i} className={m.from === "user" ? "flex justify-end" : "flex"}>
                  <div
                    className={
                      m.from === "user"
                        ? "max-w-[85%] rounded-2xl rounded-br-md bg-white/[0.09] px-3.5 py-2.5 text-sm text-white"
                        : "max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-md bg-gradient-to-br from-pink/[0.2] to-violet/[0.2] px-3.5 py-2.5 text-sm leading-relaxed text-white ring-1 ring-pink/25"
                    }
                  >
                    {m.text}
                    {m.miss && wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-neon mt-3 flex h-10 items-center justify-center px-4 text-sm font-semibold text-white">
                        Falar no WhatsApp
                      </a>
                    )}
                  </div>
                </li>
              ))}
              {suggestions.length > 0 && (
                <li className="pt-1">
                  {msgs.length > 1 && <p className="mb-2 text-xs text-white/45">Outras dúvidas</p>}
                  <div className="flex flex-wrap gap-2">
                  {suggestions.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => ask(f.question, f)}
                      className="rounded-md border border-pink/30 px-3 py-2 text-left text-xs text-blush hover:bg-pink/10"
                    >
                      {f.question}
                    </button>
                  ))}
                  </div>
                </li>
              )}
            </ol>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="flex gap-2 border-t border-white/[0.07] p-3"
            >
              <label htmlFor="faq-chat-input" className="sr-only">Sua dúvida</label>
              <input
                id="faq-chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ex.: como pago com Pix?"
                maxLength={200}
                autoComplete="off"
                className="h-11 min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.04] px-3 text-sm text-white placeholder:text-white/35 focus:border-pink/60 focus:outline-none"
              />
              <button type="submit" disabled={!input.trim()} className="btn-neon flex size-11 shrink-0 items-center justify-center text-white disabled:opacity-40" aria-label="Enviar pergunta">
                <Send className="size-4" />
              </button>
            </form>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Fechar chat de dúvidas" : "Abrir chat de dúvidas"}
        className="btn-neon flex h-14 items-center gap-2 px-5 font-semibold text-white"
      >
        {open ? <X className="size-5" /> : <MessageCircleQuestion className="size-5" />}
        <span className="hidden sm:inline">{open ? "Fechar" : "Dúvidas?"}</span>
      </button>
    </div>
  );
}
