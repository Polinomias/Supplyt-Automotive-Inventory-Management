import { useEffect, useRef, useState } from "react";
import Dashboard from "./components/Dashboard";
import Inventory from "./components/Inventory";
import Layout from "./components/Layout";
import Login from "./components/Login";
import { Analytics, Branches, Payments, Profits, Sales, Settings, Suppliers, Taxes } from "./components/Modules";
import InventoryHistory from "./components/InventoryHistory";
import PartsCatalog from "./components/PartsCatalog";
import { ToastStack, type Toast } from "./components/ui";
import { branches as initialBranches, paymentMethods as initialPaymentMethods, products as initialProducts, sales as initialSales, suppliers as initialSuppliers, taxes as initialTaxes, vehicleBrands as initialBrands } from "./mock/data";
import { buildDemoData, type DemoBackup } from "./mock/demo";
import type { AppNotification, Branch, InventoryHistoryAction, InventoryHistoryEntry, PaymentMethod, Product, Sale, Supplier, Tax, User, VehicleBrand } from "./types";
import { withUpdatedStatus } from "./lib/stock";
import { clearAppData, usePersistentState } from "./lib/storage";
import { DEFAULT_ADMIN, DEFAULT_USERS, isAdminAccount } from "./lib/accounts";
import { collectNewStockAlerts, notificationDetail, notificationKey, notificationText } from "./lib/notifications";
import { canAccessPage } from "./lib/permissions";
import { EmptyState } from "./components/ui";
import { ShieldX } from "lucide-react";

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => localStorage.getItem("supply_session") === "active");
  const [page, setPage] = useState("Dashboard global");
  const [dark, setDark] = useState(() => localStorage.getItem("supply_theme") === "dark");

  const [products, setProducts] = usePersistentState<Product[]>("supply.products", initialProducts.map(withUpdatedStatus));
  const [sales, setSales] = usePersistentState<Sale[]>("supply.sales", initialSales);
  const [taxes, setTaxes] = usePersistentState<Tax[]>("supply.taxes", initialTaxes);
  const [paymentMethods, setPaymentMethods] = usePersistentState<PaymentMethod[]>("supply.paymentMethods", initialPaymentMethods);
  const [branches, setBranches] = usePersistentState<Branch[]>("supply.branches", initialBranches);
  const [suppliers, setSuppliers] = usePersistentState<Supplier[]>("supply.suppliers", initialSuppliers);
  const [brands, setBrands] = usePersistentState<VehicleBrand[]>("supply.brands", initialBrands);
  const [users, setUsers] = usePersistentState<User[]>("supply.users", DEFAULT_USERS);
  const [sessionUserId, setSessionUserId] = usePersistentState<string>("supply.sessionUser", "");
  const [notifications, setNotifications] = usePersistentState<AppNotification[]>("supply.notifications", []);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // Historial de inventario (solo el administrador lo consulta): quién agregó,
  // editó, ajustó o descargó cada repuesto. Se acota para no crecer sin límite.
  const [inventoryHistory, setInventoryHistory] = usePersistentState<InventoryHistoryEntry[]>("supply.inventoryHistory", []);
  // Modo explicativo: datos de demostración con tema de Cabimas para capacitar.
  const [demoMode, setDemoMode] = usePersistentState<boolean>("supply.demoMode", false);
  const [demoBackup, setDemoBackup] = usePersistentState<DemoBackup | null>("supply.demoBackup", null);

  // Claves de alerta ya avisadas. Se hidrata con las notificaciones guardadas para
  // no volver a avisar de lo mismo cada vez que se abre la app.
  const knownAlerts = useRef<Set<string> | null>(null);
  if (knownAlerts.current === null) {
    knownAlerts.current = new Set(notifications.map((item) => notificationKey(item.productId, item.kind)));
  }

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("supply_theme", dark ? "dark" : "light");
  }, [dark]);

  // La cuenta principal siempre existe para no perder el acceso al sistema.
  useEffect(() => {
    setUsers((current) => current.some(isAdminAccount) ? current : [DEFAULT_ADMIN, ...current]);
  }, [setUsers]);

  // Solo existe un administrador: la cuenta principal. Cualquier otro usuario
  // con ese rol (creado antes de esta regla) pasa a Vendedor una sola vez.
  useEffect(() => {
    setUsers((current) => {
      const demoted = current.some((user) => user.role === "Administrador" && !isAdminAccount(user));
      if (!demoted) return current;
      return current.map((user) => user.role === "Administrador" && !isAdminAccount(user) ? { ...user, role: "Vendedor" as const } : user);
    });
  }, [setUsers]);

  // Usuario de la sesión: se busca en la base de usuarios por su id.
  const sessionUser = users.find((item) => item.id === sessionUserId);

  // Al cambiar de cuenta se vuelve al inicio: la página abierta pudo quedar
  // fuera de los permisos del nuevo usuario.
  useEffect(() => {
    setPage("Dashboard global");
  }, [sessionUserId]);

  // Una sesión sin usuario válido (versión anterior o cuenta eliminada) se cierra
  // para obligar a iniciar sesión de nuevo.
  useEffect(() => {
    if (!authenticated || sessionUser) return;
    localStorage.removeItem("supply_session");
    setSessionUserId("");
    setAuthenticated(false);
  }, [authenticated, sessionUser, setSessionUserId]);

  // Migración: versiones anteriores arrancaban sin marcas; se cargan las del
  // catálogo base solo cuando la lista está vacía (una única vez).
  useEffect(() => {
    if (localStorage.getItem("supply.brandsSeeded") === "1") return;
    localStorage.setItem("supply.brandsSeeded", "1");
    setBrands((current) => current.length ? current : initialBrands);
  }, [setBrands]);

  // Alertas de stock: crea una notificación por cada repuesto que entra en nivel
  // bajo o crítico y la muestra como aviso emergente. "Pocas existencias" y
  // "agotado" son avisos independientes, así que el segundo no reemplaza al primero.
  useEffect(() => {
    if (!authenticated || !sessionUser) return;
    const known = knownAlerts.current ?? new Set<string>();
    knownAlerts.current = known;
    const created = collectNewStockAlerts(products, known, () => crypto.randomUUID());
    if (!created.length) return;
    setNotifications((current) => [...created, ...current].slice(0, 50));
    setToasts((current) => [...current, ...created.map((item) => ({
      id: item.id,
      title: notificationText(item.kind, item.productName),
      description: notificationDetail(item.sku, item.stock),
      tone: item.kind === "out" ? "danger" as const : "warning" as const,
    }))].slice(-4));
  }, [products, authenticated, sessionUser, setNotifications]);

  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      splash.classList.add("app-splash--hidden");
      window.setTimeout(() => splash.remove(), reduce ? 0 : 320);
    }, reduce ? 300 : 700);
    return () => window.clearTimeout(timer);
  }, []);

  if (!authenticated || !sessionUser) return <Login users={users} onLogin={(user) => { setSessionUserId(user.id); setAuthenticated(true); }} />;

  // El usuario del sistema es exactamente la cuenta con la sesión abierta.
  const user: User = sessionUser;

  // Contraseña del administrador para autorizar, desde otros roles, cambios
  // sobre información ya registrada (editar, ajustar o eliminar). Se valida
  // contra la cuenta principal real, así respeta los cambios de clave.
  const verifyAdminPassword = (password: string) => {
    const account = users.find(isAdminAccount);
    return Boolean(account?.password) && account?.password === password;
  };
  // La sesión del propio administrador no vuelve a pedir su contraseña.
  const adminVerifier = isAdminAccount(user) ? undefined : verifyAdminPassword;

  // Registra una acción en el historial de inventario con el usuario actual.
  const recordInventoryEvent = (action: InventoryHistoryAction, product: string, detail?: string) => {
    setInventoryHistory((current) => [{
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      user: user.name,
      action,
      product,
      detail,
    }, ...current].slice(0, 500));
  };

  const completeSale = (sale: Sale) => {
    setSales((current) => [sale, ...current]);
    setProducts((current) => current.map((product) => {
      const sold = sale.items.find((item) => item.productId === product.id);
      return sold ? withUpdatedStatus({ ...product, stock: Math.max(0, product.stock - sold.quantity) }) : product;
    }));
    // Cada artículo vendido queda en el historial como descarga de inventario.
    if (sale.items.length) {
      setInventoryHistory((current) => [
        ...sale.items.map((item) => ({
          id: crypto.randomUUID(),
          at: sale.recordedAt ?? new Date().toISOString(),
          user: user.name,
          action: "venta" as const,
          product: item.name,
          detail: `−${item.quantity} por la venta ${sale.id}${sale.customer ? ` · ${sale.customer}` : ""}`,
        })),
        ...current,
      ].slice(0, 500));
    }
  };

  const resetData = () => {
    clearAppData();
    window.location.reload();
  };

  // Al activarlo se guarda la información real y se cargan datos de demostración
  // (productos con asesoría, ventas de la semana, sucursales e IVA de Cabimas).
  // Al desactivarlo se recupera todo tal como estaba.
  const toggleDemoMode = () => {
    if (demoMode) {
      const backup = demoBackup;
      setProducts(backup?.products ?? []);
      setSales(backup?.sales ?? []);
      setSuppliers(backup?.suppliers ?? []);
      setBranches(backup?.branches ?? []);
      setTaxes(backup?.taxes ?? []);
      setPaymentMethods(backup?.paymentMethods ?? []);
      setInventoryHistory(backup?.inventoryHistory ?? []);
      setDemoBackup(null);
      setDemoMode(false);
    } else {
      setDemoBackup({ products, sales, suppliers, branches, taxes, paymentMethods, inventoryHistory });
      const demo = buildDemoData();
      setProducts(demo.products.map(withUpdatedStatus));
      setSales(demo.sales);
      setSuppliers(demo.suppliers);
      setBranches(demo.branches);
      setTaxes(demo.taxes);
      setPaymentMethods(demo.paymentMethods);
      setInventoryHistory(demo.inventoryHistory);
      setDemoMode(true);
    }
    // Los avisos del juego de datos anterior ya no aplican.
    setNotifications([]);
    knownAlerts.current = new Set<string>();
  };

  // Al abrir la campana los avisos se marcan como leídos: el contador se limpia.
  const markAllRead = () => setNotifications((current) => current.some((item) => !item.read) ? current.map((item) => item.read ? item : { ...item, read: true }) : current);

  const dismissToast = (id: string) => setToasts((current) => current.filter((item) => item.id !== id));

  const screens: Record<string, React.ReactNode> = {
    "Dashboard global": <Dashboard navigate={setPage} products={products} sales={sales} user={user} />,
    Sucursales: <Branches branches={branches} onChange={setBranches} />,
    Repuestos: <PartsCatalog products={products} setProducts={setProducts} brands={brands} setBrands={setBrands} user={user} onHistory={recordInventoryEvent} verifyAdminPassword={adminVerifier} />,
    Inventario: <Inventory items={products} setItems={setProducts} brands={brands} user={user} onHistory={recordInventoryEvent} verifyAdminPassword={adminVerifier} />,
    "Historial de inventario": <InventoryHistory entries={inventoryHistory} />,
    Proveedores: <Suppliers suppliers={suppliers} onChange={setSuppliers} />,
    Ventas: <Sales products={products} sales={sales} paymentMethods={paymentMethods} taxes={taxes} onComplete={completeSale} />,
    Ganancias: <Profits sales={sales} />,
    "Análisis de ventas": <Analytics sales={sales} products={products} />,
    Impuestos: <Taxes taxes={taxes} onChange={setTaxes} />,
    "Métodos de pago": <Payments paymentMethods={paymentMethods} onChange={setPaymentMethods} />,
    Configuración: <Settings onResetData={resetData} profile={user} users={users} setUsers={setUsers} demoMode={demoMode} onToggleDemoMode={toggleDemoMode} />,
  };

  // Guardia de acceso: si la página abierta no corresponde al rol, se avisa en
  // lugar de renderizarla (defensa adicional al menú lateral filtrado).
  const screen = canAccessPage(user.role, page) ? screens[page] : <EmptyState icon={<ShieldX size={34}/>} title="No tienes acceso a esta sección" description="Tu rol no tiene permiso para esta página. Solicita al administrador que te lo habilite si lo necesitas."/>;

  return <>
    <Layout page={page} setPage={setPage} dark={dark} setDark={setDark} notifications={notifications} onMarkAllRead={markAllRead} user={user} demoMode={demoMode} logout={() => { localStorage.removeItem("supply_session"); setSessionUserId(""); setAuthenticated(false); }}>{screen}</Layout>
    <ToastStack toasts={toasts} onDismiss={dismissToast} />
  </>;
}
