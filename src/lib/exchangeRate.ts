import { useCallback, useEffect, useState } from "react";
import { bs } from "./format";

/** Tasa oficial publicada por el BCV, tal como la expone el espejo público de datos. */
export type BcvRate = {
  /** Valor de 1 USD en bolívares. */
  rate: number;
  /** Día de publicación del BCV en formato YYYY-MM-DD. */
  date: string;
  /** Momento en que se consultó, en ISO UTC. */
  fetchedAt: string;
};

const RATE_KEY = "supply.exchangeRate";
const META_KEY = "supply.bcvRate";
const BCV_BASE = "https://rates.dolarvzla.com/bcv";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha de Venezuela (America/Caracas) en YYYY-MM-DD. */
export function caracasDateKey(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftDate(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function fetchDay(key: string): Promise<BcvRate | null> {
  const [year, month, day] = key.split("-").map(Number);
  const response = await fetch(`${BCV_BASE}/${year}/${month}/${day}.json`, { cache: "no-store" });
  if (!response.ok) return null;
  const data: unknown = await response.json();
  if (!data || typeof data !== "object") return null;
  const record = data as { date?: unknown; usd?: unknown };
  const rate = Number(record.usd);
  const date = record.date;
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (typeof date !== "string" || !DATE_PATTERN.test(date)) return null;
  return { rate, date, fetchedAt: new Date().toISOString() };
}

/**
 * Busca la tasa del día en Venezuela; si el BCV aún no publicó la del día,
 * retrocede hasta encontrar la última vigente (fines de semana y feriados).
 */
export async function fetchLatestBcvRate(): Promise<BcvRate> {
  const today = caracasDateKey(new Date());
  for (let offset = 0; offset < 10; offset += 1) {
    const quote = await fetchDay(shiftDate(today, -offset));
    if (quote) return quote;
  }
  throw new Error("El BCV aún no publicó una tasa reciente");
}

function isValidRate(value: unknown): value is BcvRate {
  if (!value || typeof value !== "object") return false;
  const quote = value as Partial<BcvRate>;
  return typeof quote.rate === "number"
    && Number.isFinite(quote.rate)
    && quote.rate > 0
    && typeof quote.date === "string"
    && DATE_PATTERN.test(quote.date)
    && typeof quote.fetchedAt === "string";
}

export function readCachedBcvRate(): BcvRate | null {
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidRate(parsed)) return parsed;
    }
    // Compatibilidad con instalaciones que ya tenían una tasa guardada a mano.
    const legacy: unknown = JSON.parse(window.localStorage.getItem(RATE_KEY) || "null");
    if (typeof legacy === "number" && Number.isFinite(legacy) && legacy > 0) {
      return { rate: legacy, date: "", fetchedAt: "" };
    }
  } catch {
    // almacenamiento corrupto o no disponible
  }
  return null;
}

function persistRate(quote: BcvRate) {
  try {
    window.localStorage.setItem(RATE_KEY, JSON.stringify(quote.rate));
    window.localStorage.setItem(META_KEY, JSON.stringify(quote));
  } catch {
    // almacenamiento no disponible o lleno: se ignora
  }
}

function isFetchedToday(quote: BcvRate | null): boolean {
  return Boolean(quote?.fetchedAt && caracasDateKey(quote.fetchedAt) === caracasDateKey(new Date()));
}

type RateStatus = "idle" | "loading" | "ok" | "error";

/** Tasa BCV con consulta automática, caché del día y botón de actualización. */
export function useBcvRate() {
  const [quote, setQuote] = useState<BcvRate | null>(readCachedBcvRate);
  const [status, setStatus] = useState<RateStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const next = await fetchLatestBcvRate();
      persistRate(next);
      setQuote(next);
      setStatus("ok");
      return next;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo consultar el BCV");
      setStatus("error");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isFetchedToday(quote)) void refresh();
    // Solo se consulta al entrar: el botón "Actualizar" hace las siguientes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { quote, status, error, refresh, updatedToday: isFetchedToday(quote) };
}

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("es-VE", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function shortTime(iso: string): string {
  const time = new Intl.DateTimeFormat("es-VE", {
    timeZone: "America/Caracas",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
  // es-VE escribe "p. m."; evita dejar "p. m.." al cerrar la frase.
  return time.replace(/\.$/, "");
}

/** Texto visible bajo el título: siempre dice qué día es la tasa y cuándo se consultó. */
export function rateMessage(quote: BcvRate | null, status: RateStatus, error: string | null): string {
  if (!quote) {
    return status === "loading" || status === "idle"
      ? "Consultando la tasa oficial del BCV…"
      : `No se pudo consultar el BCV. ${error ?? "Inténtalo de nuevo."}`;
  }
  if (!quote.date || !quote.fetchedAt) {
    return status === "error"
      ? `No se pudo consultar el BCV. Se muestra la tasa guardada (${bs(quote.rate)}); pulsa Actualizar para intentarlo de nuevo.`
      : "Tasa guardada anteriormente. Pulsa Actualizar para traer la del BCV.";
  }
  const published = longDate(quote.date);
  const consulted = shortTime(quote.fetchedAt);
  if (status === "error") {
    return `Sin conexión: tasa del BCV del ${published}, guardada el ${longDate(caracasDateKey(quote.fetchedAt))} a las ${consulted}.`;
  }
  const isToday = quote.date === caracasDateKey(new Date());
  return isToday
    ? `Tasa de hoy (${published}) del BCV, actualizada hoy a las ${consulted}.`
    : `Tasa vigente del BCV del ${published}, consultada hoy a las ${consulted}.`;
}
