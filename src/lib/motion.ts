import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

/**
 * Mantiene un nodo montado mientras se reproduce su animación de salida.
 * Devuelve `mounted` (si debe renderizarse) y `active` (si está en estado "abierto",
 * que dispara la transición de entrada).
 */
export function usePresence(open: boolean, exitMs = 180) {
  const [mounted, setMounted] = useState(open);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = requestAnimationFrame(() => setActive(true));
      return () => cancelAnimationFrame(frame);
    }

    setActive(false);
    const timer = window.setTimeout(() => setMounted(false), exitMs);
    return () => window.clearTimeout(timer);
  }, [open, exitMs]);

  return { mounted, active };
}

/** Retardo escalonado (stagger) para listas: 30–80ms entre elementos. */
export function stagger(index: number, step = 32, max = 12): CSSProperties {
  return { "--stagger": `${Math.min(index, max) * step}ms` } as CSSProperties;
}
