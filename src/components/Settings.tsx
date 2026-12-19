import { useEffect, useState } from "react";
import { BarChart3, Building2, Check, Eye, EyeOff, GraduationCap, Pencil, Plus, RotateCcw, Settings2, ShieldCheck, ShoppingCart, Trash2, UserRound, Users, X } from "lucide-react";
import type { Role, User } from "../types";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Toggle } from "./ui";
import { PageTitle } from "./shared";
import { isAdminAccount } from "../lib/accounts";
import { initials } from "../lib/profile";
import { ROLE_ABILITIES, canAccessSettingsSection } from "../lib/permissions";
import { DEMO_GUIDE } from "../mock/demo";
import { usePersistentState } from "../lib/storage";

type AppSettings = {
  general: { idioma: string; moneda: string };
  empresa: { nombre: string; rif: string; direccion: string; telefono: string; email: string; web: string };
  inventario: { umbralMinimo: number; alertas: boolean; redondeo: string };
  ventas: { iva: number; moneda: string; metodo: string; folio: number };
};

const DEFAULT_SETTINGS: AppSettings = {
  general: { idioma: "Español", moneda: "USD — Dólar estadounidense" },
  empresa: { nombre: "Supply Repuestos C.A.", rif: "J-40582173-2", direccion: "", telefono: "", email: "", web: "" },
  inventario: { umbralMinimo: 5, alertas: true, redondeo: "Sin redondeo" },
  ventas: { iva: 16, moneda: "USD", metodo: "Efectivo", folio: 1000 },
};

const SECTIONS: { label: string; icon: typeof Settings2 }[] = [
  { label: "Mi perfil", icon: UserRound },
  { label: "General", icon: Settings2 },
  { label: "Empresa", icon: Building2 },
  { label: "Usuarios y roles", icon: Users },
  { label: "Inventario", icon: BarChart3 },
  { label: "Ventas", icon: ShoppingCart },
  { label: "Modo explicativo", icon: GraduationCap },
];

type UserValues = { name: string; email: string; role: Role; password: string };

const USER_EMPTY: UserValues = { name: "", email: "", role: "Vendedor", password: "" };

export function Settings({ onResetData, profile, users, setUsers, demoMode, onToggleDemoMode }: {
  onResetData: () => void;
  profile: User;
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  demoMode: boolean;
  onToggleDemoMode: () => void;
}) {
  const [section, setSection] = useState("Mi perfil");
  const [settings, setSettings] = usePersistentState<AppSettings>("supply.settings", DEFAULT_SETTINGS);
  const [userModal, setUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userValues, setUserValues] = useState(USER_EMPTY);
  const [userError, setUserError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const setGeneral = (patch: Partial<AppSettings["general"]>) => setSettings((current) => ({ ...current, general: { ...current.general, ...patch } }));
  const setEmpresa = (patch: Partial<AppSettings["empresa"]>) => setSettings((current) => ({ ...current, empresa: { ...current.empresa, ...patch } }));
  const setInventario = (patch: Partial<AppSettings["inventario"]>) => setSettings((current) => ({ ...current, inventario: { ...current.inventario, ...patch } }));
  const setVentas = (patch: Partial<AppSettings["ventas"]>) => setSettings((current) => ({ ...current, ventas: { ...current.ventas, ...patch } }));

  // Por ahora el único idioma activo es Español: si quedó otro guardado de antes, se corrige.
  useEffect(() => {
    if (settings.general.idioma !== "Español") setGeneral({ idioma: "Español" });
  }, [settings.general.idioma]);

  function flashSaved() {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  function openUserModal(user: User | null = null) {
    setEditingUser(user);
    setUserValues(user ? { name: user.name, email: user.email, role: user.role, password: user.password ?? "" } : USER_EMPTY);
    setUserError("");
    setShowPassword(false);
    setUserModal(true);
  }

  function closeUserModal() {
    setUserModal(false);
    setEditingUser(null);
    setUserValues(USER_EMPTY);
    setUserError("");
  }

  function saveUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = userValues.name.trim();
    const email = userValues.email.trim();
    const registered = users.some((user) => user.email.trim().toLowerCase() === email.toLowerCase() && user.id !== editingUser?.id);
    if (registered) {
      setUserError("Ya existe un usuario con ese correo. Usa otro o edita el existente.");
      return;
    }
    if (editingUser) {
      setUsers((current) => current.map((user) => user.id === editingUser.id ? { ...user, ...userValues, name, email } : user));
    } else {
      setUsers((current) => [...current, { id: crypto.randomUUID(), ...userValues, name, email }]);
    }
    closeUserModal();
  }

  function deleteUser(id: string) {
    setUsers((current) => current.filter((user) => user.id !== id));
  }

  // El perfil edita la cuenta con la sesión abierta dentro de la base de usuarios.
  const patchProfile = (patch: Partial<User>) => setUsers((current) => current.map((user) => user.id === profile.id ? { ...user, ...patch } : user));

  // Solo el administrador ve las secciones del sistema; el resto solo su perfil.
  const visibleSections = SECTIONS.filter(({ label }) => canAccessSettingsSection(profile.role, label));
  const currentSection = visibleSections.some(({ label }) => label === section) ? section : "Mi perfil";

  return <div className="space-y-6">
    <PageTitle title="Configuración" subtitle="Gestiona tu empresa, usuarios y preferencias." />
    <div className="grid gap-6 lg:grid-cols-[.7fr_1.3fr]">
      <Card className="h-fit p-3 lg:p-4">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {visibleSections.map(({ label, icon: Icon }) => <button key={label} onClick={() => setSection(label)} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${currentSection === label ? "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300" : "text-slate-500 hover:bg-slate-50 dark:hover:bg-neutral-800"}`}><Icon size={18}/>{label}</button>)}
        </nav>
      </Card>

      <Card className="p-6">
        <div key={currentSection} className="enter-up">
          {currentSection === "Mi perfil" && <ProfileSection profile={profile} setProfile={patchProfile} />}
          {currentSection === "General" && <GeneralSection settings={settings} setGeneral={setGeneral} onReset={() => setConfirmReset(true)} />}
          {currentSection === "Empresa" && <EmpresaSection settings={settings} setEmpresa={setEmpresa} />}
          {currentSection === "Usuarios y roles" && <UsersSection users={users} currentId={profile.id} onAdd={() => openUserModal()} onEdit={openUserModal} onDelete={deleteUser} />}
          {currentSection === "Inventario" && <InventorySettings settings={settings} setInventario={setInventario} />}
          {currentSection === "Ventas" && <SalesSettings settings={settings} setVentas={setVentas} />}
          {currentSection === "Modo explicativo" && <DemoModeSection demoMode={demoMode} onToggle={onToggleDemoMode} />}
        </div>
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5 dark:border-neutral-800">
          {saved && <span className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400"><Check size={16}/> Cambios guardados</span>}
          <Button onClick={flashSaved}>Guardar cambios</Button>
        </div>
      </Card>
    </div>

    <Modal open={userModal} title={editingUser ? "Editar usuario" : "Nuevo usuario"} subtitle={editingUser ? editingUser.email : "Crea la cuenta con su contraseña de acceso."} onClose={closeUserModal} size="sm">
      <form onSubmit={saveUser} className="space-y-4">
        <Field label="Nombre completo"><Input value={userValues.name} onChange={(event) => setUserValues({ ...userValues, name: event.target.value })} placeholder="Ej. Ana Rodríguez" required/></Field>
        <Field label="Correo electrónico"><Input type="email" value={userValues.email} onChange={(event) => setUserValues({ ...userValues, email: event.target.value })} placeholder="usuario@supply.com" required/></Field>
        <Field label="Contraseña" hint="Con esta clave inicia sesión."><div className="relative"><Input type={showPassword ? "text" : "password"} value={userValues.password} onChange={(event) => setUserValues({ ...userValues, password: event.target.value })} placeholder="Mínimo 4 caracteres" minLength={4} className="pr-11" required/><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div></Field>
        <Field label="Rol" hint={editingUser && isAdminAccount(editingUser) ? "La cuenta principal es la única administradora." : "Solo la cuenta principal es administradora; al resto se le asigna Vendedor o Almacenista."}><Select value={userValues.role} onChange={(event) => setUserValues({ ...userValues, role: event.target.value as Role })}>{editingUser && isAdminAccount(editingUser) ? <option>Administrador</option> : null}<option>Vendedor</option><option>Almacenista</option></Select></Field>
        {userError && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{userError}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {editingUser && !isAdminAccount(editingUser) && editingUser.id !== profile.id ? <Button type="button" variant="danger" onClick={() => { deleteUser(editingUser.id); closeUserModal(); }}><Trash2 size={16}/> Eliminar</Button> : <span/>}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={closeUserModal}>Cancelar</Button><Button type="submit">{editingUser ? "Guardar cambios" : "Crear usuario"}</Button></div>
        </div>
      </form>
    </Modal>

    <Modal open={confirmReset} title="Restablecer datos" onClose={() => setConfirmReset(false)} size="sm">
      <p className="text-sm text-slate-500">Se eliminarán <b className="text-slate-900 dark:text-white">todos</b> los productos, ventas, proveedores, marcas, impuestos y la configuración guardada en este navegador. Esta acción no se puede deshacer.</p>
      <div className="mt-6 flex justify-end gap-3"><Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancelar</Button><Button variant="danger" onClick={onResetData}><RotateCcw size={16}/> Restablecer todo</Button></div>
    </Modal>
  </div>;
}

/**
 * Modo explicativo (solo administradores): carga un juego de datos de
 * demostración ambientado en Cabimas para explicar y asesorar sin arriesgar
 * la información real del negocio.
 */
function DemoModeSection({ demoMode, onToggle }: { demoMode: boolean; onToggle: () => void }) {
  return <>
    <h2 className="text-lg font-bold">Modo explicativo</h2>
    <p className="mb-6 text-sm text-slate-500">Carga datos de demostración con tema de Cabimas para explicar el sistema, mostrar reportes y asesorar al cliente sobre cada repuesto.</p>

    <div className="mb-4 flex flex-col gap-4 rounded-2xl border border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
      <div>
        <p className="flex items-center gap-2 font-bold">Datos de demostración {demoMode ? <Badge tone="warning">Activado</Badge> : <Badge tone="neutral">Desactivado</Badge>}</p>
        <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-500">{demoMode ? "Estás viendo el catálogo de ejemplo con asesoría por producto, ventas de la semana, sucursales e IVA de Cabimas. Recuerda desactivarlo para volver a tus datos reales." : "Al activarlo se guarda tu información actual y se recupera tal como estaba cuando la desactives."}</p>
      </div>
      <Toggle checked={demoMode} onChange={onToggle} label="Activar o desactivar el modo explicativo" />
    </div>

    <p className="mb-6 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">Al activar se reemplazan temporalmente productos, ventas, proveedores, sucursales, impuestos y métodos de pago. Nada de eso se pierde: al desactivar se restaura exactamente lo que tenías.</p>

    <h3 className="mb-3 font-bold">Qué incluye la demostración</h3>
    <ul className="mb-6 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 dark:text-neutral-300">
      <li className="rounded-xl border border-slate-100 p-3 dark:border-neutral-800">16 repuestos y accesorios de vehículos con su asesoría comercial.</li>
      <li className="rounded-xl border border-slate-100 p-3 dark:border-neutral-800">10 ventas de los últimos 5 días para los reportes, ganancias y el gráfico del panel.</li>
      <li className="rounded-xl border border-slate-100 p-3 dark:border-neutral-800">3 sucursales de Cabimas (La Rosa, Las 40's y Bello Monte) con IVA del 16 %.</li>
      <li className="rounded-xl border border-slate-100 p-3 dark:border-neutral-800">4 proveedores de la zona y 4 métodos de pago de uso común.</li>
    </ul>

    <h3 className="mb-3 font-bold">Asesoría por producto</h3>
    <p className="mb-3 text-xs text-slate-500">Cada producto del modo explicativo lleva su explicación, para que el vendedor sepa a quién va destinado. También se ve en el inventario y al momento de vender.</p>
    <div className="grid gap-3 lg:grid-cols-2">
      {DEMO_GUIDE.map((item) => <div key={item.name} className="rounded-xl border border-slate-100 p-4 dark:border-neutral-800"><b className="text-sm">{item.name}</b><p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{item.compatibility}</p><p className="mt-1.5 text-xs text-slate-600 dark:text-neutral-300">{item.description}</p></div>)}
    </div>
  </>;
}

function ProfileSection({ profile, setProfile }: { profile: User; setProfile: (patch: Partial<User>) => void }) {
  return <>
    <h2 className="text-lg font-bold">Mi perfil</h2>
    <p className="mb-6 text-sm text-slate-500">Tu nombre se usa en el saludo del panel y en tu cuenta.</p>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Nombre completo"><Input value={profile.name} onChange={(event) => setProfile({ name: event.target.value })} placeholder="Ej. Ana Rodríguez"/></Field>
      <Field label="Correo electrónico"><Input type="email" value={profile.email} onChange={(event) => setProfile({ email: event.target.value })} placeholder="usuario@supply.com"/></Field>
      <Field label="Rol" hint="Solo un administrador puede cambiarlo en «Usuarios y roles»."><div className="flex h-[46px] items-center"><Badge tone="info">{profile.role}</Badge></div></Field>
    </div>
  </>;
}

function GeneralSection({ settings, setGeneral, onReset }: { settings: AppSettings; setGeneral: (patch: Partial<AppSettings["general"]>) => void; onReset: () => void }) {
  return <>
    <h2 className="text-lg font-bold">Preferencias generales</h2>
    <p className="mb-6 text-sm text-slate-500">Personaliza la experiencia de tu organización.</p>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Idioma" hint="English y Português estarán disponibles próximamente."><Select value={settings.general.idioma} onChange={(event) => setGeneral({ idioma: event.target.value })}><option>Español</option><option disabled>English (próximamente)</option><option disabled>Português (próximamente)</option></Select></Field>
      <Field label="Moneda principal"><Select value={settings.general.moneda} onChange={(event) => setGeneral({ moneda: event.target.value })}><option>USD — Dólar estadounidense</option><option>Bs. — Bolívar</option><option>EUR — Euro</option></Select></Field>
    </div>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-100 bg-rose-50/60 p-4 dark:border-rose-950 dark:bg-rose-950/30">
      <div><p className="text-sm font-semibold text-rose-700 dark:text-rose-300">Restablecer datos</p><p className="text-xs text-rose-600/80 dark:text-rose-400/80">Borra toda la información guardada y vuelve al estado inicial.</p></div>
      <Button variant="danger" onClick={onReset}><RotateCcw size={16}/> Restablecer</Button>
    </div>
  </>;
}

function EmpresaSection({ settings, setEmpresa }: { settings: AppSettings; setEmpresa: (patch: Partial<AppSettings["empresa"]>) => void }) {
  return <>
    <h2 className="text-lg font-bold">Datos de la empresa</h2>
    <p className="mb-6 text-sm text-slate-500">Esta información aparece en tus reportes y documentos.</p>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Nombre de la empresa"><Input value={settings.empresa.nombre} onChange={(event) => setEmpresa({ nombre: event.target.value })} placeholder="Ej. Supply Repuestos C.A."/></Field>
      <Field label="RIF / NIT"><Input value={settings.empresa.rif} onChange={(event) => setEmpresa({ rif: event.target.value })} placeholder="Ej. J-40582173-2"/></Field>
      <Field label="Dirección" className="sm:col-span-2"><Input value={settings.empresa.direccion} onChange={(event) => setEmpresa({ direccion: event.target.value })} placeholder="Ej. Av. Principal, galpón 7"/></Field>
      <Field label="Teléfono"><Input value={settings.empresa.telefono} onChange={(event) => setEmpresa({ telefono: event.target.value })} placeholder="Ej. +58 212 000 0000"/></Field>
      <Field label="Correo electrónico"><Input type="email" value={settings.empresa.email} onChange={(event) => setEmpresa({ email: event.target.value })} placeholder="contacto@empresa.com"/></Field>
      <Field label="Sitio web" className="sm:col-span-2"><Input value={settings.empresa.web} onChange={(event) => setEmpresa({ web: event.target.value })} placeholder="https://empresa.com"/></Field>
    </div>
  </>;
}

function UsersSection({ users, currentId, onAdd, onEdit, onDelete }: { users: User[]; currentId: string; onAdd: () => void; onEdit: (user: User) => void; onDelete: (id: string) => void }) {
  return <>
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-bold">Usuarios y roles</h2><p className="text-sm text-slate-500">Administra quién accede, con qué contraseña y con qué permisos.</p></div>
      <Button onClick={onAdd}><Plus size={17}/> Nuevo usuario</Button>
    </div>
    {users.length ? <div className="mb-6 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-neutral-800 dark:border-neutral-800">{users.map((user) => {
      const locked = isAdminAccount(user) || user.id === currentId;
      return <div className="flex flex-wrap items-center gap-3 p-4" key={user.id}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">{initials(user.name)}</span>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div>
        {user.id === currentId && <Badge tone="success">Tú</Badge>}
        {isAdminAccount(user) && <Badge tone="neutral">Principal</Badge>}
        <Badge tone="info">{user.role}</Badge>
        <button type="button" onClick={() => onEdit(user)} aria-label={`Editar ${user.name}`} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-950/40"><Pencil size={16}/></button>
        {!locked && <button type="button" onClick={() => onDelete(user.id)} aria-label={`Eliminar ${user.name}`} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"><Trash2 size={16}/></button>}
      </div>;
    })}</div> : <div className="mb-6"><EmptyState icon={<Users size={30}/>} title="Sin usuarios adicionales" description="Crea usuarios con su contraseña y asígnales un rol para delegar el trabajo."/></div>}

    <h3 className="mb-3 flex items-center gap-2 font-bold"><ShieldCheck size={17}/> Permisos por rol</h3>
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
      <table className="w-full min-w-[780px] text-left text-sm">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-neutral-950"><tr><th className="px-4 py-3 font-semibold">Rol</th><th className="px-4 py-3 font-semibold">Ver catálogo e inventario</th><th className="px-4 py-3 font-semibold">Gestionar inventario</th><th className="px-4 py-3 font-semibold">Registrar ventas</th><th className="px-4 py-3 font-semibold">Finanzas</th><th className="px-4 py-3 font-semibold">Configuración</th><th className="px-4 py-3 font-semibold">Historial de inventario</th></tr></thead>
        <tbody>{(Object.keys(ROLE_ABILITIES) as Role[]).map((role) => { const row = ROLE_ABILITIES[role]; return <tr key={role} className="border-t border-slate-100 dark:border-neutral-800"><td className="px-4 py-3 font-semibold">{role}</td>{[row.viewCatalog, row.manageInventory, row.sell, row.finance, row.configure, row.viewHistory].map((allowed, index) => <td className="px-4 py-3" key={index}>{allowed ? <Check size={17} className="text-emerald-500"/> : <X size={17} className="text-slate-300 dark:text-neutral-600"/>}</td>)}</tr>; })}</tbody>
      </table>
    </div>
    <p className="mt-3 text-xs text-slate-400">Estos permisos se aplican en toda la aplicación: el menú lateral, los botones y cada sección los respetan. El rol Administrador no se asigna: solo existe la cuenta principal.</p>
  </>;
}

function InventorySettings({ settings, setInventario }: { settings: AppSettings; setInventario: (patch: Partial<AppSettings["inventario"]>) => void }) {
  return <>
    <h2 className="text-lg font-bold">Inventario</h2>
    <p className="mb-6 text-sm text-slate-500">Define cómo se controlan las existencias y las alertas.</p>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Umbral mínimo de stock" hint="Se usa como valor por defecto al crear productos."><Input type="number" min="0" value={settings.inventario.umbralMinimo} onChange={(event) => setInventario({ umbralMinimo: Number(event.target.value) || 0 })}/></Field>
      <Field label="Redondeo de precios"><Select value={settings.inventario.redondeo} onChange={(event) => setInventario({ redondeo: event.target.value })}><option>Sin redondeo</option><option>Al entero superior</option><option>A 0,05</option><option>A 0,10</option></Select></Field>
    </div>
    <div className="mt-6 flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-neutral-800"><div><p className="text-sm font-semibold">Alertas de inventario</p><p className="text-xs text-slate-500">Notificar cuando un producto llegue al mínimo.</p></div><Toggle checked={settings.inventario.alertas} onChange={() => setInventario({ alertas: !settings.inventario.alertas })} label="Alertas de inventario"/></div>
  </>;
}

function SalesSettings({ settings, setVentas }: { settings: AppSettings; setVentas: (patch: Partial<AppSettings["ventas"]>) => void }) {
  return <>
    <h2 className="text-lg font-bold">Ventas</h2>
    <p className="mb-6 text-sm text-slate-500">Valores por defecto al registrar una venta.</p>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="IVA por defecto (%)"><Input type="number" min="0" step="0.01" value={settings.ventas.iva} onChange={(event) => setVentas({ iva: Number(event.target.value) || 0 })}/></Field>
      <Field label="Moneda de venta"><Select value={settings.ventas.moneda} onChange={(event) => setVentas({ moneda: event.target.value })}><option>USD</option><option>Bs.</option></Select></Field>
      <Field label="Método de pago por defecto"><Input value={settings.ventas.metodo} onChange={(event) => setVentas({ metodo: event.target.value })} placeholder="Ej. Efectivo"/></Field>
      <Field label="Prefijo de folio"><Input type="number" min="1" value={settings.ventas.folio} onChange={(event) => setVentas({ folio: Number(event.target.value) || 0 })}/></Field>
    </div>
  </>;
}
