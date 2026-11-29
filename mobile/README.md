# App móvil (Flutter) — pendiente

Esta carpeta queda reservada para la app Android de los productores. No forma
parte de esta entrega.

El servidor ya tiene todo lo que la app necesita, con el SDK oficial de
PocketBase para Dart:

| La app necesita | Cómo se consulta |
|---|---|
| Entrar con su código | `productores` con `filter: codigo = "P-0001"` |
| Anunciar una entrega (con hasta 3 fotos) | `create` en `lotes` (multipart); el servidor devuelve `codigo` |
| Sus lotes y su etapa | `v_lotes` con `filter: productor = "<id>"` |
| Detalle y línea de tiempo | `v_lotes/<id>` y `eventos` con `filter: lote = "<id>"` |
| Cancelar mientras esté anunciado | `update` en `lotes` con `{ "estado": "cancelado" }` |
| Su cuenta y sus pagos | `v_cuentas/<id>` y `pagos` con `filter: productor = "<id>"` |
| Precios y factores de calidad | `productos` (factores: A 100 %, B 70 %, C 40 %) |
| Ver cambios al momento | suscripción en tiempo real a `lotes` y `eventos` |
