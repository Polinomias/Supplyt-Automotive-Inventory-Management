import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, RefObject } from "react";
import { AlertTriangle, CircleAlert, Info, X } from "lucide-react";
import { usePresence } from "../../lib/motion";

export function Button({ className = "", variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const styles = { primary: "bg-sky-600 text-white hover:bg-sky-700 shadow-sm shadow-sky-200 dark:shadow-none", secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800", ghost: "text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800", danger: "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950" };
  return <button className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 dark:focus:ring-offset-neutral-950 disabled:opacity-50 ${styles[variant]} ${className}`} {...props} />;
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-500 dark:focus:border-sky-500 dark:focus:ring-sky-950/60 ${className}`} {...props} />;
}

export function Select({ className = "", children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-sky-500 dark:focus:ring-sky-950/60 ${className}`} {...props}>{children}</select>;
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-neutral-300">{label}</span>{children}{hint && <span className="mt-1.5 block text-xs text-slate-400">{hint}</span>}</label>;
}

export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <section style={style} className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.025)] dark:border-neutral-800 dark:bg-neutral-900 ${className}`}>{children}</section>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "success" | "warning" | "danger" | "info" | "neutral" }) {
  const colors = { success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", warning: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300", danger: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300", info: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300", neutral: "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${colors[tone]}`}>{children}</span>;
}

export function Modal({ open, title, subtitle, children, onClose, size = "md" }: { open: boolean; title: string; subtitle?: string; children: ReactNode; onClose: () => void; size?: "sm" | "md" | "lg" }) {
  const { mounted, active } = usePresence(open, 160);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;
  const width = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" }[size];

  // Se renderiza en un portal a <body>: las páginas viven dentro de un contenedor
  // animado (con `transform`), y cualquier `transform` distinto de `none` convierte
  // a ese contenedor en el bloque contenedor de `position: fixed`. Sin el portal, el
  // modal se centraría respecto al contenido de la página (arriba o recortado).
  return createPortal(<div data-state={active ? "open" : "closed"} className="modal-root fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={onClose}>
    <div data-state={active ? "open" : "closed"} role="dialog" aria-modal="true" aria-label={title} className={`modal-panel max-h-[92vh] w-full ${width} overflow-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-neutral-900`} onMouseDown={(event) => event.stopPropagation()}>
      <div className="mb-5 flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold">{title}</h2>{subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}</div><button onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-neutral-800" aria-label="Cerrar"><X size={20} /></button></div>
      {children}
    </div>
  </div>, document.body);
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange?: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-sky-600" : "bg-slate-300 dark:bg-neutral-700"}`}><span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${checked ? "translate-x-5" : "translate-x-0"}`} /></button>;
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-6 py-14 text-center dark:border-neutral-800">
    <span className="text-slate-300 dark:text-neutral-600">{icon}</span>
    <p className="mt-3 font-semibold">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>;
}

/** Cierra un panel flotante al hacer clic fuera o pulsar Escape. */
export function useClickOutside<T extends HTMLElement>(ref: RefObject<T | null>, onOutside: () => void, active: boolean, panelRef?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    function handlePointer(event: PointerEvent) {
      const target = event.target as Node;
      // El panel se renderiza en un portal fuera del anchor: sin esta comprobación,
      // el pointerdown sobre una opción cerraba el menú antes de que llegara el click
      // y la acción (cerrar sesión, eliminar, editar...) nunca se ejecutaba con ratón
      // o trackpad. En pantalla táctil no se emitía pointerdown, por eso sí funcionaba.
      if (ref.current?.contains(target)) return;
      if (panelRef?.current?.contains(target)) return;
      onOutside();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onOutside();
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [ref, onOutside, active, panelRef]);
}

/**
 * Panel flotante anclado a su botón (`anchorRef`).
 *
 * Se renderiza en un portal a <body> con coordenadas fijas por dos motivos:
 * 1. Ningún contenedor con scroll lo recorta (la tabla del inventario usa
 *    `overflow-x-auto`, que convierte el desborde vertical en recorte).
 * 2. Puede desplegarse hacia ARRIBA cuando debajo del botón no cabe, en vez de
 *    quedar cortado por el borde de la ventana.
 */
export function DropdownPanel({ open, align = "right", width = "w-56", padded = true, className = "", anchorRef, panelRef: externalPanelRef, children }: {
  open: boolean;
  align?: "left" | "right";
  width?: string;
  padded?: boolean;
  className?: string;
  anchorRef: RefObject<HTMLDivElement | null>;
  /** Ref opcional del padre para que `useClickOutside` ignore clics dentro del portal. */
  panelRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const { mounted, active } = usePresence(open, 140);
  const internalPanelRef = useRef<HTMLDivElement>(null);
  const panelRef = internalPanelRef;
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number; flipped: boolean } | null>(null);

  useLayoutEffect(() => {
    if (!mounted) return;
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) return;

    const place = () => {
      const anchorRect = anchor.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const margin = 8;
      const left = Math.min(
        Math.max(margin, align === "right" ? anchorRect.right - panelRect.width : anchorRect.left),
        window.innerWidth - panelRect.width - margin,
      );
      const roomBelow = anchorRect.bottom + margin + panelRect.height <= window.innerHeight - margin;
      const roomAbove = anchorRect.top - margin - panelRect.height >= margin;
      const flipped = !roomBelow && roomAbove;
      setPosition({
        left,
        top: flipped ? undefined : anchorRect.bottom + margin,
        bottom: flipped ? window.innerHeight - anchorRect.top + margin : undefined,
        flipped,
      });
    };

    // Primero se coloca fuera de pantalla para medirlo, luego se posiciona (sin parpadeo).
    place();
    // El panel sigue anclado aunque se haga scroll o se redimensione la ventana.
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [mounted, align, anchorRef, children]);

  if (!mounted) return null;

  const style: React.CSSProperties = position
    ? {
      left: position.left,
      top: position.top,
      bottom: position.bottom,
      transformOrigin: `${align === "right" ? "right" : "left"} ${position.flipped ? "bottom" : "top"}`,
    }
    : { left: -9999, top: 0 };

  return createPortal(<div
    ref={(node) => {
      panelRef.current = node;
      if (externalPanelRef) externalPanelRef.current = node;
    }}
    data-state={active ? "open" : "closed"}
    data-placement={position?.flipped ? "top" : "bottom"}
    style={style}
    className={`menu-pop fixed z-40 ${padded ? "p-2" : "p-0"} ${width} overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-900 ${className}`}
  >
    {children}
  </div>, document.body);
}

export type DropdownItem = { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean };

export function DropdownMenu({ label, icon, items, align = "right", buttonClassName = "" }: { label: string; icon: ReactNode; items: DropdownItem[]; align?: "left" | "right"; buttonClassName?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false), open, panelRef);
  return <div className="relative" ref={ref}>
    <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} className={`rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 dark:hover:bg-neutral-800 ${open ? "bg-slate-100 dark:bg-neutral-800" : ""} ${buttonClassName}`}>{icon}</button>
    <DropdownPanel open={open} align={align} anchorRef={ref} panelRef={panelRef}>
      <div role="menu" className="space-y-0.5">
        {items.map((item) => <button key={item.label} role="menuitem" onClick={() => { setOpen(false); item.onSelect(); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${item.danger ? "text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40" : "text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800"}`}>{item.icon}{item.label}</button>)}
      </div>
    </DropdownPanel>
  </div>;
}

export type Toast = {
  id: string;
  title: string;
  description?: string;
  tone?: "info" | "warning" | "danger";
};

const toastTone = {
  info: { surface: "border-sky-200 bg-white text-slate-800 dark:border-sky-900 dark:bg-neutral-900 dark:text-neutral-100", icon: "text-sky-600 dark:text-sky-400" },
  warning: { surface: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100", icon: "text-amber-600 dark:text-amber-400" },
  danger: { surface: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100", icon: "text-rose-600 dark:text-rose-400" },
};

/** Notificación emergente: entra deslizándose y se va sola; al cerrarla anima la salida. */
function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [active, setActive] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const tone = toast.tone ?? "info";
  const Icon = tone === "danger" ? CircleAlert : tone === "warning" ? AlertTriangle : Info;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setActive(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Cierre automático: primero reproduce la salida y luego avisa al contenedor.
  useEffect(() => {
    const timer = window.setTimeout(() => setLeaving(true), 5200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), 200);
    return () => window.clearTimeout(timer);
  }, [leaving, onDismiss, toast.id]);

  return <div data-state={active && !leaving ? "open" : "closed"} role="status" className={`toast-card pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-2xl ${toastTone[tone].surface}`}>
    <Icon className={`mt-0.5 shrink-0 ${toastTone[tone].icon}`} size={19} />
    <div className="min-w-0 flex-1"><p className="text-sm font-bold">{toast.title}</p>{toast.description && <p className="mt-0.5 text-xs opacity-80">{toast.description}</p>}</div>
    <button onClick={() => setLeaving(true)} aria-label="Cerrar notificación" className="-mr-1 -mt-1 shrink-0 rounded-lg p-1.5 opacity-60 transition-opacity hover:opacity-100"><X size={15} /></button>
  </div>;
}

/** Pila de notificaciones emergentes, abajo a la derecha de la ventana. */
export function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  if (!toasts.length) return null;

  return createPortal(<div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3">
    {toasts.map((toast) => <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />)}
  </div>, document.body);
}
