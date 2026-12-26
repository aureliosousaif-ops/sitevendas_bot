"use client";

import { NotificationBell } from "@/components/site/notification-bell";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X, LayoutDashboard, Shield } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Início" },
  { href: "/bots", label: "Bots" },
  { href: "/#planos", label: "Planos" },
  { href: "/#como-funciona", label: "Como funciona" },
  { href: "/#faq", label: "FAQ" },
  { href: "/suporte", label: "Suporte" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user, loading } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Fecha o menu ao trocar de rota (ajuste de estado durante o render, sem efeito).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : !href.includes("#") && pathname.startsWith(href));

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled || open ? "border-b border-white/[0.06] bg-ink/75 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:h-[72px]">
        <Logo />

        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "whitespace-nowrap rounded-lg px-2.5 py-2 text-sm transition-colors xl:px-3 hover:text-white focus-visible:outline-2",
                isActive(n.href) ? "text-white" : "text-white/65",
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {!loading && user ? (
            <>
              <NotificationBell />
              {user.can_access_admin && (
                <Link href="/admin" className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-white/70 hover:text-white">
                  <Shield className="size-4" aria-hidden /><span className="hidden xl:inline">Admin</span><span className="sr-only xl:hidden">Admin</span>
                </Link>
              )}
              <Link href="/painel" className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-white/10 px-4 text-sm text-white hover:bg-white/5">
                <LayoutDashboard className="size-4" /> Meu painel
              </Link>
            </>
          ) : (
            <Link href="/entrar" className="inline-flex h-10 items-center rounded-xl px-4 text-sm text-white/75 hover:text-white">
              Entrar
            </Link>
          )}
          <Link href="/bots" className={cn("btn-neon h-10 items-center whitespace-nowrap rounded-xl px-5 text-sm font-semibold text-white transition-shadow", user ? "hidden xl:inline-flex" : "inline-flex")}>
            Conhecer os bots
          </Link>
        </div>

        {!loading && user && <NotificationBell className="ml-auto lg:hidden" />}
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-xl text-white lg:hidden"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="menu-mobile"
            aria-label="Menu móvel"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "100dvh" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden bg-ink/95 lg:hidden"
          >
            <div className="flex flex-col gap-1 px-4 pb-10 pt-4">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 font-display text-lg text-white/85 hover:bg-white/5">
                  {n.label}
                </Link>
              ))}
              <div className="my-4 h-px bg-white/10" />
              {user ? (
                <>
                  <Link href="/painel" onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 text-white/85 hover:bg-white/5">Meu painel</Link>
                  {user.can_access_admin && <Link href="/admin" onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 text-white/85 hover:bg-white/5">Painel administrativo</Link>}
                </>
              ) : (
                <Link href="/entrar" onClick={() => setOpen(false)} className="rounded-xl px-4 py-3.5 text-white/85 hover:bg-white/5">Entrar</Link>
              )}
              <Link href="/bots" onClick={() => setOpen(false)} className="btn-neon mt-3 inline-flex h-12 items-center justify-center rounded-xl font-semibold text-white">
                Conhecer os bots
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
