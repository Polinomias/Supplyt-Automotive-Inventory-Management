import { useEffect, useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button, Input, Modal } from "./ui";

/** Acción delicada en espera de la contraseña del administrador. */
export type AdminGuardAction = { description: string; run: () => void };

/**
 * Guardián de acciones delicadas: editar, ajustar o eliminar lo que ya existe
 * en el inventario y en el catálogo de marcas exige la contraseña del
 * administrador cuando la sesión pertenece a otro rol (almacenista).
 *
 * Si `verify` es undefined la sesión ya es del administrador y la acción se
 * ejecuta directo. La contraseña se pide en cada acción: no se recuerda.
 */
export function useAdminGuard(verify?: (password: string) => boolean) {
  const [pending, setPending] = useState<AdminGuardAction | null>(null);

  function guard(description: string, run: () => void) {
    if (!verify) {
      run();
      return;
    }
    setPending({ description, run });
  }

  return { guard, pending, clear: () => setPending(null) };
}

/**
 * Diálogo de verificación: pide SOLO la contraseña del administrador (la
 * cuenta principal es única, no hace falta elegir usuario). Al cancelar, la
 * acción se descarta y el modal original (edición, ajuste o borrado) queda
 * abierto con sus datos intactos.
 */
export default function AdminVerificationModal({ pending, verify, onClose }: {
  pending: AdminGuardAction | null;
  verify: (password: string) => boolean;
  onClose: () => void;
}) {
  // Se conserva la última acción para que la animación de cierre no muestre
  // un panel vacío cuando el prop ya volvió a null.
  const [current, setCurrent] = useState<AdminGuardAction | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!pending) return;
    setCurrent(pending);
    setPassword("");
    setShow(false);
    setError("");
  }, [pending]);

  function confirm() {
    if (!current) return;
    if (verify(password)) {
      onClose();
      current.run();
    } else {
      // El diálogo permanece abierto para reintentar sin perder lo escrito.
      setError("Contraseña incorrecta. Verifica e inténtalo de nuevo.");
    }
  }

  return <Modal open={Boolean(pending)} title="Autorización del administrador" subtitle={current?.description} onClose={onClose} size="sm">
    <form onSubmit={(event) => { event.preventDefault(); confirm(); }} className="space-y-5">
      <p className="flex items-start gap-3 rounded-xl bg-sky-50 p-3 text-sm text-slate-600 dark:bg-sky-950/50 dark:text-neutral-300"><ShieldCheck size={20} className="mt-0.5 shrink-0 text-sky-600 dark:text-sky-400"/>Esta acción modifica información existente y necesita la contraseña del administrador para continuar. Se pide cada vez: no se recuerda entre acciones.</p>
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          value={password}
          onChange={(event) => { setPassword(event.target.value); setError(""); }}
          placeholder="Contraseña del administrador"
          autoFocus
          required
          aria-label="Contraseña del administrador"
          className="pr-11"
        />
        <button type="button" onClick={() => setShow((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}>{show ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex justify-end gap-3"><Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">Confirmar</Button></div>
    </form>
  </Modal>;
}
