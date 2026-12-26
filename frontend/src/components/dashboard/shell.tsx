"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NotificationBell } from "@/components/site/notification-bell";
import { MascotAvatar, MascotLoader } from "@/components/brand/mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

/** Estrutura dos painéis (cliente e admin) com proteção de rota no cliente. A autorização real é feita pela API. */
export function DashboardShell({
  nav,
  title,
  requireStaff = false,
  children,
}: {
  nav: NavItem[];
  title: string;
  requireStaff?: boolean;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/entrar?next=${encodeURIComponent(pathname)}`);
    else if (requireStaff && !user.can_access_admin) router.replace("/painel");
  }, [loading, user, requireStaff, router, pathname]);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  if (loading || !user || (requireStaff && !user.can_access_admin)) {
    return <main className="flex min-h-[100svh] items-center justify-center"><MascotLoader label="Verificando seu acesso…" /></main>;
  }

  const active = (n: NavItem) => (n.exact ? pathname === n.href : pathname === n.href || pathname.startsWith(n.href + "/"));

  const sidebar = (
    <nav aria-label={title} className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5"><Logo href="/" /><NotificationBell className="hidden lg:block" align="left" /></div>
      <p className="px-5 pb-2 pt-4 font-display text-[10px] font-semibold text-white/35">{title}</p>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {nav.map((n) => (
          <li key={n.href}>
            <Link
              href={n.href}
              aria-current={active(n) ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
                active(n) ? "bg-gradient-to-r from-pink/20 to-violet/10 text-white ring-1 ring-pink/30" : "text-white/60 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <n.icon className={cn("size-[18px]", active(n) ? "text-pink" : "")} aria-hidden />
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="border-t border-white/[0.06] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <MascotAvatar size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name || user.email}</p>
            <p className="truncate text-xs text-white/45">{user.email}</p>
          </div>
          <button
            onClick={async () => { await logout(); router.replace("/"); }}
            className="inline-flex size-9 items-center justify-center rounded-lg text-white/50 hover:bg-white/5 hover:text-white"
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-[100svh]">
      <aside className="sticky top-0 hidden h-[100svh] w-64 shrink-0 border-r border-white/[0.06] bg-ink-2/60 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/60" aria-label="Fechar menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-white/10 bg-ink-2">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink/80 px-4 backdrop-blur-xl lg:hidden">
          <button onClick={() => setOpen(true)} className="inline-flex size-11 items-center justify-center rounded-xl text-white" aria-label="Abrir menu" aria-expanded={open}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Logo />
          <NotificationBell className="ml-auto" />
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
