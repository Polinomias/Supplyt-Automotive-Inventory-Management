import { useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  CarFront,
  ChevronDown,
  CircleDollarSign,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Truck,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import type { AppNotification, User } from "../types";
import { Badge, DropdownPanel, useClickOutside } from "./ui";
import { initials } from "../lib/profile";
import { openManual } from "../lib/manual";
import { notificationDetail, notificationText, timeAgo } from "../lib/notifications";
import { canAccessPage } from "../lib/permissions";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  /** Solo la cuenta administradora lo ve (p. ej. el manual de usuario). */
  adminOnly?: boolean;
  /** No navega a una página: ejecuta una acción. */
  action?: () => void;
};

const navigation: { section: string; items: NavItem[] }[] = [
  { section: "Gestión global", items: [
    { label: "Dashboard global", icon: LayoutDashboard },
    { label: "Sucursales", icon: Building2 },
  ]},
  { section: "Catálogos", items: [
    { label: "Repuestos", icon: CarFront },
    { label: "Inventario", icon: Boxes },
    { label: "Historial de inventario", icon: History },
    { label: "Proveedores", icon: Truck },
  ]},
  { section: "Operaciones", items: [
    { label: "Ventas", icon: WalletCards },
  ]},
  { section: "Finanzas", items: [
    { label: "Ganancias", icon: CircleDollarSign },
    { label: "Análisis de ventas", icon: BarChart3 },
    { label: "Impuestos", icon: ReceiptText },
    { label: "Métodos de pago", icon: WalletCards },
  ]},
  { section: "Sistema", items: [
    { label: "Manual de usuario", icon: BookOpen, adminOnly: true, action: openManual },
    { label: "Configuración", icon: Settings },
  ]},
];

export default function Layout({
  page,
  setPage,
  dark,
  setDark,
  logout,
  notifications,
  onMarkAllRead,
  user,
  demoMode,
  children,
}: {
  page: string;
  setPage: (page: string) => void;
  dark: boolean;
  setDark: (dark: boolean) => void;
  logout: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  user: User;
  demoMode: boolean;
  children: React.ReactNode;
}) {
  const [mobile, setMobile] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  // Avisos que estaban sin leer al abrir la campana: se resaltan en esa visita.
  const [freshIds, setFreshIds] = useState<string[]>([]);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsPanelRef = useRef<HTMLDivElement>(null);
  const profilePanelRef = useRef<HTMLDivElement>(null);
  const unread = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);
  // El menú lateral solo muestra las páginas que el rol puede usar; el manual
  // de usuario es exclusivo de la cuenta administradora.
  const visibleNavigation = useMemo(() => navigation
    .map((group) => ({ ...group, items: group.items.filter((item) => item.adminOnly ? user.role === "Administrador" : canAccessPage(user.role, item.label)) }))
    .filter((group) => group.items.length > 0), [user.role]);

  useClickOutside(notificationsRef, () => setNotificationsOpen(false), notificationsOpen, notificationsPanelRef);
  useClickOutside(profileRef, () => setProfileOpen(false), profileOpen, profilePanelRef);

  // Al abrir la campana las notificaciones se dan por leídas automáticamente.
  function toggleNotifications() {
    const next = !notificationsOpen;
    setNotificationsOpen(next);
    setProfileOpen(false);
    if (!next) return;
    setFreshIds(notifications.filter((item) => !item.read).map((item) => item.id));
    onMarkAllRead();
  }

  const navigate = (nextPage: string) => {
    setPage(nextPage);
    setMobile(false);
    setProfileOpen(false);
  };

  return <div>
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-neutral-950 dark:text-neutral-100">
      {mobile && <button aria-label="Cerrar menú" onClick={() => setMobile(false)} className="fade-in fixed inset-0 z-30 bg-slate-950/30 lg:hidden"/>}
      <aside className={`drawer-ease fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-slate-200 bg-white p-4 transition-transform duration-300 dark:border-neutral-800 dark:bg-neutral-900 ${mobile ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="mb-5 flex h-12 items-center gap-3 px-2">
          <img src="/logo.jpg" alt="Logo de Supply" className="h-10 w-10 rounded-xl object-cover shadow-sm"/>
          <div><p className="text-lg font-extrabold tracking-tight">Supply</p><p className="text-[10px] uppercase tracking-[.16em] text-slate-400">Sistema de Inventario</p></div>
          <button onClick={() => setMobile(false)} className="ml-auto lg:hidden" aria-label="Cerrar menú"><X/></button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto pr-1">
          {visibleNavigation.map((group) => <div key={group.section}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">{group.section}</p>
            <div className="space-y-1">{group.items.map((item) => <button key={item.label} onClick={() => item.action ? item.action() : navigate(item.label)} aria-label={item.adminOnly ? "Abrir el manual de usuario en PDF" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${page === item.label ? "bg-sky-600 text-white shadow-md shadow-sky-200 dark:shadow-none" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-neutral-800 dark:hover:text-white"}`}><item.icon size={18}/>{item.label}{item.adminOnly && <span className="ml-auto rounded-md bg-sky-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">PDF</span>}</button>)}</div>
          </div>)}
        </nav>
        <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-neutral-800">
          <button onClick={() => navigate("Configuración")} className="flex w-full items-center gap-3 text-left">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">{initials(user.name)}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold">{user.name}</p><p className="truncate text-[10px] text-slate-400">{user.role}</p></div>
            <ChevronDown size={15} className="text-slate-400"/>
          </button>
        </div>
      </aside>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8 dark:border-neutral-800 dark:bg-neutral-900/85">
          <button onClick={() => setMobile(true)} className="rounded-xl p-2 hover:bg-slate-100 lg:hidden" aria-label="Abrir menú"><Menu/></button>
          <div className="ml-auto flex items-center gap-1">
            {demoMode && <span className="hidden md:block" title="Estás viendo datos de demostración"><Badge tone="warning">Modo explicativo</Badge></span>}
            <button onClick={() => setDark(!dark)} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800" aria-label="Cambiar tema">{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
            <div className="relative" ref={notificationsRef}>
              <button onClick={toggleNotifications} className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800" aria-label={unread ? `Notificaciones (${unread} sin leer)` : "Notificaciones"}>
                <Bell size={19}/>
                {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-rose-500 px-0.5 text-[8px] font-bold text-white dark:border-neutral-900">{unread}</span>}
              </button>
              <DropdownPanel open={notificationsOpen} padded={false} width="w-[min(23rem,calc(100vw-2rem))]" anchorRef={notificationsRef} panelRef={notificationsPanelRef}>
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-neutral-800"><div><p className="font-bold">Notificaciones</p><p className="text-xs text-slate-500">{notifications.length ? `${notifications.length} avisos de inventario` : "Sin avisos"}</p></div></div>
                <div className="max-h-80 overflow-y-auto">{notifications.map((item) => <button key={item.id} onClick={() => { navigate("Inventario"); setNotificationsOpen(false); }} className={`flex w-full gap-3 border-b border-slate-100 p-4 text-left transition-colors hover:bg-slate-50 dark:border-neutral-800 dark:hover:bg-neutral-800 ${freshIds.includes(item.id) ? "bg-sky-50/70 dark:bg-sky-950/25" : ""}`}><span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${item.kind === "out" ? "bg-rose-500" : "bg-amber-400"}`}/><div className="min-w-0"><p className="text-sm font-semibold">{notificationText(item.kind, item.productName)}</p><p className="mt-1 text-xs text-slate-500">{notificationDetail(item.sku, item.stock)}</p><p className="mt-1 text-[11px] text-slate-400">{timeAgo(item.createdAt)}</p></div></button>)}</div>
                {!notifications.length && <div className="p-8 text-center"><Bell className="mx-auto text-slate-300"/><p className="mt-2 text-sm font-semibold">Todo está al día</p><p className="mt-1 text-xs text-slate-500">Aquí aparecerán los avisos de stock bajo o agotado.</p></div>}
              </DropdownPanel>
            </div>
            <div className="mx-2 hidden h-7 w-px bg-slate-200 sm:block"/>
            <div className="relative hidden sm:block" ref={profileRef}>
              <button onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-neutral-800"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-200 to-cyan-300 text-xs font-bold text-sky-900">{initials(user.name)}</div><ChevronDown size={15} className="text-slate-400"/></button>
              <DropdownPanel open={profileOpen} padded={false} width="w-64" anchorRef={profileRef} panelRef={profilePanelRef}>
                <div className="space-y-1 border-b border-slate-100 px-3 py-3 dark:border-neutral-800"><p className="truncate text-sm font-bold">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p><Badge tone="info">{user.role}</Badge></div>
                <div className="p-2">
                  <button onClick={() => navigate("Configuración")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800"><UserRound size={17}/> Mi perfil</button>
                  <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"><LogOut size={17}/> Cerrar sesión</button>
                </div>
              </DropdownPanel>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1560px] p-4 sm:p-6 lg:p-8"><div key={page} className="enter-up">{children}</div></main>
      </div>
    </div>
  </div>;
}
