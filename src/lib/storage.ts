import { useEffect, useState } from "react";

/** Prefijo de todas las claves de la app (no toca `supply_session` ni `supply_theme`). */
export const STORAGE_PREFIX = "supply.";

/**
 * Estado de React persistido en localStorage. La primera lectura es perezosa,
 * tolera JSON corrupto y arranca con `initial` cuando aún no hay nada guardado.
 */
export function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // almacenamiento no disponible o lleno: se ignora
    }
  }, [key, value]);

  return [value, setValue] as const;
}

/** Borra todos los datos guardados por la app (productos, ventas, configuración...). */
export function clearAppData() {
  try {
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // se ignora
  }
}
