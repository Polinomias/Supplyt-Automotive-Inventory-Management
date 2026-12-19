# Supply — Inventario y ventas

Panel administrativo responsive para una empresa de repuestos automotrices. Incluye autenticación simulada, dashboard, inventario, ventas, analítica, sucursales, impuestos, métodos de pago y configuración.

## Instalación

```bash
npm install
npm run dev
```

El servidor de Figma Make ya se inicia automáticamente. Para generar una versión de producción:

```bash
npm run build
```

## Acceso de demostración

- Correo: `admin@supply.com`
- Contraseña: `supply2025`

La autenticación es simulada y requiere un correo válido y una contraseña de al menos seis caracteres.

## Estructura

- `src/components` — pantallas, layout y componentes compartidos
- `src/components/ui` — primitives de interfaz reutilizables
- `src/mock` — datos de demostración separados de la UI
- `src/services` — capa async preparada para sustituirse por un backend
- `src/types` — entidades TypeScript compartidas
- `src/App.tsx` — protección de sesión y composición de módulos

## Tecnologías

React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React y Recharts.
