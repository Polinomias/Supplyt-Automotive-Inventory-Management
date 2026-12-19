/** Nombre legible a partir del correo (p. ej. ana.rodriguez@x.com → "Ana Rodriguez"). */
export function nameFromEmail(email: string) {
  const local = email.split("@")[0] ?? "";
  const words = local.split(/[._\-+]+/).filter(Boolean);
  if (!words.length) return "";
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

/** Primer nombre, para el saludo del panel. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** Iniciales del nombre (p. ej. "Carlos Ruiz" → "CR"). */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return (words[0].charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : "")).toUpperCase();
}

/** Saludo según la hora del día: mañana, tarde o noche. */
export function greetingFor(date: Date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Fecha larga en español de hoy (p. ej. "Miércoles, 14 de octubre"). */
export function longDateFor(date: Date = new Date()) {
  const text = new Intl.DateTimeFormat("es-VE", { weekday: "long", day: "numeric", month: "long" }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
