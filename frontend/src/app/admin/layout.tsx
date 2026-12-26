"use client";

import { BarChart3, Boxes, FolderTree, Headphones, Landmark, Megaphone, Receipt, Repeat, ScrollText, Settings, TicketPercent, Users } from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/dashboard/shell";

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: BarChart3, exact: true },
  { href: "/admin/produtos", label: "Produtos", icon: Boxes },
  { href: "/admin/categorias", label: "Categorias", icon: FolderTree },
  { href: "/admin/pedidos", label: "Pedidos", icon: Receipt },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/assinaturas", label: "Assinaturas", icon: Repeat },
  { href: "/admin/financeiro", label: "Financeiro", icon: Landmark },
  { href: "/admin/cupons", label: "Cupons", icon: TicketPercent },
  { href: "/admin/conteudo", label: "Conteúdo do site", icon: Megaphone },
  { href: "/admin/suporte", label: "Suporte", icon: Headphones },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/logs", label: "Logs", icon: ScrollText },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell nav={NAV} title="Administração" requireStaff>{children}</DashboardShell>;
}
