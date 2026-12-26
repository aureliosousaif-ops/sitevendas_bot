"use client";

import { Bell, Bot, CreditCard, Headphones, LayoutGrid, Receipt, Repeat, Settings, UserRound } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/dashboard/shell";

const NAV: NavItem[] = [
  { href: "/painel", label: "Visão geral", icon: LayoutGrid, exact: true },
  { href: "/painel/bots", label: "Meus bots", icon: Bot },
  { href: "/painel/assinaturas", label: "Minhas assinaturas", icon: Repeat },
  { href: "/painel/pedidos", label: "Pedidos", icon: Receipt },
  { href: "/painel/pagamentos", label: "Pagamentos", icon: CreditCard },
  { href: "/painel/notificacoes", label: "Notificações", icon: Bell },
  { href: "/painel/suporte", label: "Suporte", icon: Headphones },
  { href: "/painel/dados", label: "Dados pessoais", icon: UserRound },
  { href: "/painel/configuracoes", label: "Configurações", icon: Settings },
];

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell nav={NAV} title="Minha conta">{children}</DashboardShell>;
}
