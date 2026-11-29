# AgroAcopio

Plataforma de gestión del centro de acopio de una cooperativa agropecuaria.
Reemplaza la libreta y los papeles sueltos: los productores anuncian sus
entregas, el centro pesa, clasifica, paga y despacha, y todo queda registrado.

| Pieza | Carpeta | Tecnología | Estado |
|---|---|---|---|
| Servidor central | `backend/` | PocketBase **0.40.6** (hooks en JavaScript) | Completo |
| Panel del personal | `web/` | React 19 + Vite + React Router + SDK `pocketbase` | Completo |
| App de productores | `mobile/` | Flutter (Android) | Fuera de esta entrega (ver `mobile/README.md`) |

Las aplicaciones no se hablan entre sí: todo pasa por el servidor.

---

## Cómo levantar el proyecto desde cero

Requisitos: **Node.js 20 o superior** (con npm) y un navegador moderno.

### 1. Servidor (PocketBase)

1. Descarga PocketBase **v0.40.6** para tu sistema desde
   <https://github.com/pocketbase/pocketbase/releases/tag/v0.40.6>
   (`pocketbase_0.40.6_windows_amd64.zip` o `pocketbase_0.40.6_linux_amd64.zip`).
2. Copia el ejecutable (`pocketbase` o `pocketbase.exe`) dentro de `backend/`.
3. Arranca el servidor desde `backend/`:

   ```bash
   cd backend
   ./pocketbase serve
   ```

   En Windows: `.\pocketbase.exe serve`. El servidor queda en
   <http://127.0.0.1:8090>. La carpeta `pb_data/` ya trae el esquema y los
   datos de prueba, así que arranca con datos.

4. **Refrescar los datos de prueba (recomendado antes de una demostración).**
   Las fechas de los datos se calculan a partir del día en que se cargan. Para
   que los vencimientos y las llegadas previstas tengan sentido el día de hoy:

   ```bash
   ./pocketbase seed
   ```

   Borra los datos y los vuelve a cargar con fechas de hoy. Se puede ejecutar
   con el servidor en marcha.

5. (Opcional) Panel de administración de PocketBase en
   <http://127.0.0.1:8090/_/>. Crea tu superusuario con
   `./pocketbase superuser upsert admin@agroacopio.cu unaContraseñaLarga`.

### 2. Panel web (React)

```bash
cd web
npm install
npm run dev
```

Abre <http://localhost:5173>. Si el servidor está en otra dirección, copia
`web/.env.example` a `web/.env` y cambia `VITE_PB_URL`.

Para una versión de producción: `npm run build` (queda en `web/dist/`) y
`npm run preview` para probarla.

### 3. App móvil

No forma parte de esta entrega. El servidor ya expone todo lo que la app necesita
(ver `mobile/README.md`).

---

## Comprobar las garantías del servidor

`backend/pruebas/garantias.mjs` habla directo con la API, sin el panel, e
intenta romper cada regla: saltarse etapas, crear eventos a mano, cambiar
valores congelados, fijar códigos, despachar de más o fuera de orden, pagar de
más, borrar registros, y lanzar despachos y pagos **simultáneos**. Cada intento
debe fallar.

```bash
cd backend
./pocketbase seed           # datos limpios
node pruebas/garantias.mjs  # 40 comprobaciones
./pocketbase seed           # las pruebas modifican datos: volver a cargarlos
```

| Garantía | Dónde se cumple |
|---|---|
| 1. Orden del proceso | `pb_hooks/lib/reglas.js` → `TRANSICIONES` y `validarCambioLote` |
| 2. Historial | `registrarEvento` en la misma transacción; colección `eventos` con creación, edición y borrado bloqueados |
| 3. Existencias | `validarDespacho` (lee la existencia dentro de la transacción) |
| 4. Primero vence, primero sale | `validarDespacho` (busca un lote del mismo producto que venza antes) |
| 5. Pagos | `validarPago`; `pagos` sin edición ni borrado |
| 6. Valores congelados | `CAMPOS_POR_CAMBIO`: cada campo solo se acepta en su cambio de etapa; `precio_kg` lo copia el servidor |
| 7. Códigos | `siguienteCodigo`; enviar `codigo` responde 400; índices únicos |
| 8. Coherencia | Los valores calculados viven en vistas SQL (`v_lotes`, `v_cuentas`, `v_inventario`); el panel usa tiempo real |

**Casos simultáneos.** Cada creación o edición se guarda dentro de una
transacción explícita (`pb_hooks/reglas.pb.js`). PocketBase escribe en SQLite
con una sola conexión de escritura, así que dos transacciones no pueden correr
a la vez: la segunda empieza cuando la primera ya guardó, y su validación ve la
existencia o el saldo ya descontados.

**Nada calculado se guarda.** Peso neto, valor, vencimiento, existencia y saldo
se calculan en las vistas SQL definidas en `pb_migrations/1764400000_esquema.js`.

---

## Estructura de carpetas

```
backend/
  pb_migrations/       esquema de colecciones y vistas (como código)
  pb_hooks/
    reglas.pb.js       conecta las reglas con cada colección
    seed.pb.js         comando ./pocketbase seed
    lib/reglas.js      las reglas del centro
    lib/seed.js        datos de prueba con fechas relativas a hoy
  pb_data/             base de datos con los datos de prueba (se sube a git)
  pruebas/             pruebas de las garantías contra la API
web/
  src/
    App.jsx            todas las rutas
    componentes/       Libreta (menú + hoja), Sello, LineaTiempo, comunes
    hooks/useDatos.js  carga de datos + tiempo real + estado de conexión
    hooks/useExito.jsx mensajes de éxito que se ocultan solos
    lib/               cliente PocketBase, formatos y mensajes de error
    paginas/           una página por ruta
    estilos/           tokens (colores, modo oscuro), base, componentes, páginas
mobile/                pendiente (app Flutter)
docs/                  diseño y guion de defensa
```

---

## Limitación de seguridad

La orden prohíbe la autenticación, así que **el servidor no puede saber quién
hace cada petición**. Cualquiera que conozca la dirección del servidor puede leer
todos los datos, y una petición hecha a mano puede avanzar un lote, registrar un
despacho o un pago como si fuera el personal. El código de productor es una
comodidad y una barrera mínima para la app, no una medida de seguridad.

Lo que **sí** está garantizado aunque se use la API directamente es que las reglas
del centro se cumplen: nadie puede saltarse etapas, alterar el historial, cambiar
valores congelados, despachar de más o pagar de más.

Para cerrarla haría falta **autenticación y roles**: una colección de usuarios del
personal (tipo Auth) y que cada productor entre con su propia cuenta; después,
reglas de acceso por rol, por ejemplo `@request.auth.rol = "personal"` para pesar,
aceptar, despachar y pagar, y `productor = @request.auth.id` para que cada
productor solo vea y cancele lo suyo.
