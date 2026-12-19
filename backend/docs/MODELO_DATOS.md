# Supply API — Modelo de datos

Fuente de verdad: `prisma/schema.prisma` (PostgreSQL). El esquema
`prisma/schema.sqlite.prisma` es **generado** y tiene exactamente los mismos
modelos. Diseño **portable**: los enums se modelan como `String` y los objetos
JSON como `String` (texto), para poder migrar entre PostgreSQL y SQLite.

## Diagrama entidad-relación

```mermaid
erDiagram
    USUARIO ||--o{ REFRESH_TOKEN : "emite"
    USUARIO ||--o{ RESET_TOKEN : "solicita"
    USUARIO ||--o{ VENTA : "registra"
    USUARIO ||--o{ VENTA : "anula"
    USUARIO ||--o{ MOVIMIENTO_INVENTARIO : "realiza"
    USUARIO ||--o{ AUDITORIA : "genera"

    SUCURSAL ||--o{ PRODUCTO_SUCURSAL : "tiene stock"
    SUCURSAL ||--o{ VENTA : "vende"
    SUCURSAL ||--o{ MOVIMIENTO_INVENTARIO : "origen"
    SUCURSAL ||--o{ MOVIMIENTO_INVENTARIO : "destino"

    CATEGORIA ||--o{ PRODUCTO : "clasifica"
    CATEGORIA ||--o{ IMPUESTO_CATEGORIA : "aplica"

    MARCA ||--o{ PRODUCTO : "fabrica"
    MARCA ||--o{ MODELO_VEHICULO : "posee"

    MODELO_VEHICULO ||--o{ PRODUCTO_COMPATIBILIDAD : "compatible"

    PRODUCTO ||--o{ PRODUCTO_SUCURSAL : "stock en"
    PRODUCTO ||--o{ PRODUCTO_COMPATIBILIDAD : "es compatible"
    PRODUCTO ||--o{ MOVIMIENTO_INVENTARIO : "mueve"
    PRODUCTO ||--o{ VENTA_DETALLE : "vendido en"

    VENTA ||--|{ VENTA_DETALLE : "contiene"
    VENTA }o--|| METODO_PAGO : "paga con"

    IMPUESTO ||--o{ IMPUESTO_CATEGORIA : "grava"

    USUARIO {
        string id PK
        string nombre
        string email UK
        string passwordHash
        string rol "ADMINISTRADOR | VENDEDOR | ALMACENISTA"
        boolean activo
        string avatar
        datetime createdAt
        datetime updatedAt
    }

    REFRESH_TOKEN {
        string id PK
        string usuarioId FK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
    }

    RESET_TOKEN {
        string id PK
        string usuarioId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt
    }

    SUCURSAL {
        string id PK
        string nombre
        string direccion
        string encargado
        string telefono
        boolean activa
    }

    CATEGORIA {
        string id PK
        string nombre UK
        string descripcion
    }

    MARCA {
        string id PK
        string nombre UK
        string pais
    }

    MODELO_VEHICULO {
        string id PK
        string marcaId FK
        string nombre
        int anioDesde
        int anioHasta
    }

    PRODUCTO {
        string id PK
        string sku UK
        string nombre
        string descripcion
        string categoriaId FK
        string marcaId FK
        decimal precioCosto
        decimal precioVenta
        string imagen
        int stockMinimo
        int stockTotal "denormalizado (suma de sucursales)"
        boolean activo
    }

    PRODUCTO_SUCURSAL {
        string id PK
        string productoId FK
        string sucursalId FK
        int stock
    }

    PRODUCTO_COMPATIBILIDAD {
        string id PK
        string productoId FK
        string modeloId FK
    }

    MOVIMIENTO_INVENTARIO {
        string id PK
        string productoId FK
        string tipo "ENTRADA | SALIDA | AJUSTE | TRANSFERENCIA"
        int cantidad
        string motivo
        string referencia
        string sucursalOrigenId FK
        string sucursalDestinoId FK
        string usuarioId FK
        datetime createdAt
    }

    VENTA {
        string id PK
        string folio UK
        datetime fecha
        string cliente
        string sucursalId FK
        string usuarioId FK
        string metodoPagoId FK
        string moneda "USD | BS"
        decimal tasaCambio
        decimal subtotal
        decimal descuento
        decimal impuesto
        decimal total
        string estado "COMPLETADA | PENDIENTE | ANULADA"
        string motivoAnulacion
        datetime anuladaAt
        string anuladaPorId FK
    }

    VENTA_DETALLE {
        string id PK
        string ventaId FK
        string productoId FK
        string nombreSnapshot "histórico inmutable"
        int cantidad
        decimal precioUnitario
        decimal descuento
        decimal impuesto
        decimal total
    }

    IMPUESTO {
        string id PK
        string nombre
        decimal porcentaje
        boolean activo
    }

    IMPUESTO_CATEGORIA {
        string id PK
        string impuestoId FK
        string categoriaId FK
    }

    METODO_PAGO {
        string id PK
        string nombre UK
        string moneda "USD | BS"
        boolean activo
    }

    CONFIGURACION {
        string id PK "singleton"
        string empresaNombre
        string rif
        string direccion
        string telefono
        string monedaBase
        decimal tasaCambio
        int umbralStockMinimo
    }

    AUDITORIA {
        string id PK
        string usuarioId FK
        string accion "CREAR | ACTUALIZAR | ELIMINAR | ANULAR | LOGIN ..."
        string entidad "Producto | Venta | ..."
        string entidadId
        string datosAntes "JSON en texto"
        string datosDespues "JSON en texto"
        string ip
        datetime createdAt
    }
```

## Notas de diseño

- **`Producto.stockTotal` (denormalizado).** Se mantiene sincronizado con la suma de
  `ProductoSucursal.stock` dentro de cada transacción (`src/shared/stockOps.ts`). Existe
  para poder filtrar por estado de stock (`in_stock` / `low_stock` / `out_of_stock`)
  comparando contra `stockMinimo` mediante *field references* de Prisma, de forma
  portable entre PostgreSQL y SQLite.
- **Impuestos por categoría.** `Impuesto` se relaciona con `Categoria` mediante
  `ImpuestoCategoria` (N:M). Al registrar una venta se resuelve el porcentaje activo de
  la categoría del producto. Seed: *IVA General 16 %* (resto de categorías) e
  *IVA Reducido 8 %* (categoría *Lubricantes*).
- **Snapshots en `VentaDetalle`.** Se guarda `nombreSnapshot` y `precioUnitario` del
  momento de la venta, para que el histórico sea inmutable aunque luego cambie el producto.
- **`Configuracion`** es un registro único (`id = "singleton"`) que se crea con `upsert`.
- **Moneda base USD** con `tasaCambio` configurable (de `Configuracion` o por venta) para
  expresar totales en BS.
- **Auditoría** guarda `datosAntes`/`datosDespues` como JSON serializado a texto
  (`src/shared/audit.ts`), evitando tipos JSON nativos para mantener la portabilidad.

## Migraciones

- **PostgreSQL:** `prisma/migrations/20260101000000_init/migration.sql` (aplicar con
  `pnpm db:migrate`).
- **SQLite (desarrollo/tests):** se crea con `prisma db push` (no usa migraciones).
