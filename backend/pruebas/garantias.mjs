// Pruebas "tramposas": hablan directo con la API (sin el panel) e intentan
// romper cada garantía del servidor. Cada intento debe fallar.
//
// Uso (con el servidor en marcha y los datos de prueba recién cargados):
//   ./pocketbase seed
//   node pruebas/garantias.mjs
//
// Al terminar, los datos quedan modificados: vuelve a ejecutar ./pocketbase seed.

const BASE = process.env.PB_URL || "http://127.0.0.1:8090";
const API = `${BASE}/api/collections`;

let ok = 0;
let fallos = 0;

async function pedir(metodo, ruta, cuerpo) {
  const r = await fetch(`${API}/${ruta}`, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  let datos = null;
  try { datos = await r.json(); } catch { /* 204 sin cuerpo */ }
  return { status: r.status, datos };
}

function comprobar(nombre, condicion, detalle = "") {
  if (condicion) {
    ok++;
    console.log(`  ✔ ${nombre}`);
  } else {
    fallos++;
    console.log(`  ✘ ${nombre} ${detalle}`);
  }
}

async function esperaError(nombre, metodo, ruta, cuerpo, statusEsperado = 400) {
  const r = await pedir(metodo, ruta, cuerpo);
  const msj = r.datos?.message ? ` → "${r.datos.message}"` : "";
  comprobar(`${nombre} (${r.status})${msj}`, r.status === statusEsperado, `[esperaba ${statusEsperado}]`);
  return r;
}

async function lote(codigo) {
  const r = await pedir("GET", `lotes/records?filter=${encodeURIComponent(`codigo="${codigo}"`)}`);
  return r.datos.items[0];
}
async function vlote(id) {
  return (await pedir("GET", `v_lotes/records/${id}`)).datos;
}
async function productor(codigo) {
  const r = await pedir("GET", `productores/records?filter=${encodeURIComponent(`codigo="${codigo}"`)}`);
  return r.datos.items[0];
}
async function eventosDe(id) {
  const r = await pedir("GET", `eventos/records?perPage=50&filter=${encodeURIComponent(`lote="${id}"`)}`);
  return r.datos.items;
}
const hoy = () => new Date().toISOString().slice(0, 10) + " 12:00:00.000Z";
const ayer = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10) + " 12:00:00.000Z";

const L1 = await lote("L-0001"); // tomate aceptado, 150 kg, vence primero
const L2 = await lote("L-0002"); // tomate aceptado, vence después
const L3 = await lote("L-0003"); // yuca aceptada y vencida
const L4 = await lote("L-0004"); // plátano aceptado, 300 kg
const L8 = await lote("L-0008"); // en control
const L9 = await lote("L-0009"); // recibido
const L10 = await lote("L-0010"); // anunciado
const L11 = await lote("L-0011"); // anunciado
const juan = await productor("P-0001");
const roberto = await productor("P-0003");
const tomate = L1.producto;
const puntos = (await pedir("GET", "puntos_venta/records")).datos.items;

console.log("\n1. Orden del proceso");
await esperaError("Saltar de anunciado a aceptado", "PATCH", `lotes/records/${L10.id}`, { estado: "aceptado", calidad: "A" });
await esperaError("Saltar de anunciado a en_control", "PATCH", `lotes/records/${L10.id}`, { estado: "en_control" });
await esperaError("Mover un lote aceptado (final)", "PATCH", `lotes/records/${L1.id}`, { estado: "en_control" });
await esperaError("Cancelar un lote que ya está en control", "PATCH", `lotes/records/${L8.id}`, { estado: "cancelado" });
await esperaError("Crear un lote directamente aceptado", "POST", "lotes/records",
  { productor: juan.id, producto: tomate, cantidad_estimada_kg: 10, fecha_prevista: hoy(), estado: "aceptado" });
await esperaError("Anunciar con fecha prevista de ayer", "POST", "lotes/records",
  { productor: juan.id, producto: tomate, cantidad_estimada_kg: 10, fecha_prevista: ayer() });
await esperaError("Anunciar con cantidad cero", "POST", "lotes/records",
  { productor: juan.id, producto: tomate, cantidad_estimada_kg: 0, fecha_prevista: hoy() });
await esperaError("Rechazar sin motivo", "PATCH", `lotes/records/${L8.id}`, { estado: "rechazado" });

console.log("\n2. Historial");
await esperaError("Crear un evento a mano", "POST", "eventos/records", { lote: L10.id, a: "aceptado", fecha: hoy() }, 403);
const ev = (await eventosDe(L1.id))[0];
await esperaError("Editar un evento", "PATCH", `eventos/records/${ev.id}`, { a: "rechazado" }, 403);
await esperaError("Borrar un evento", "DELETE", `eventos/records/${ev.id}`, null, 403);
const antes = (await eventosDe(L9.id)).length;
const r1 = await pedir("PATCH", `lotes/records/${L9.id}`, { estado: "en_control" });
const despues = await eventosDe(L9.id);
comprobar("Un cambio válido (recibido → en control) responde 200", r1.status === 200);
comprobar("…y el servidor escribió el evento solo", despues.length === antes + 1 && despues.some((e) => e.a === "en_control"));

console.log("\n6. Valores congelados");
await esperaError("Cambiar el peso bruto de un lote en control", "PATCH", `lotes/records/${L8.id}`, { peso_bruto_kg: 999 });
await esperaError("Cambiar la calidad de un lote aceptado", "PATCH", `lotes/records/${L1.id}`, { calidad: "C" });
await esperaError("Cambiar el precio de un lote aceptado", "PATCH", `lotes/records/${L1.id}`, { precio_kg: 1 });
await esperaError("Aceptar enviando un precio inventado", "PATCH", `lotes/records/${L8.id}`, { estado: "aceptado", calidad: "A", precio_kg: 9999 });
await esperaError("Recibir con recipiente más pesado que el bruto", "PATCH", `lotes/records/${L11.id}`,
  { estado: "recibido", peso_bruto_kg: 50, peso_recipiente_kg: 60 });
await esperaError("Pasar a control cambiando el peso a la vez", "PATCH", `lotes/records/${L8.id}`, { estado: "en_control", peso_bruto_kg: 1 });

console.log("\n7. Códigos");
await esperaError("Crear un productor con código propio", "POST", "productores/records", { codigo: "P-9999", nombre: "Pirata", telefono: "51234567" });
await esperaError("Cambiar el código de un productor", "PATCH", `productores/records/${juan.id}`, { codigo: "P-0099" });
await esperaError("Anunciar un lote con código propio", "POST", "lotes/records",
  { codigo: "L-9999", productor: juan.id, producto: tomate, cantidad_estimada_kg: 10, fecha_prevista: hoy() });
await esperaError("Cambiar el código de un lote", "PATCH", `lotes/records/${L10.id}`, { codigo: "L-0500" });
await esperaError("Teléfono con 7 dígitos", "POST", "productores/records", { nombre: "Nuevo", telefono: "1234567" });
await esperaError("Teléfono repetido", "POST", "productores/records", { nombre: "Nuevo", telefono: juan.telefono });

console.log("\n3. Existencias  ·  4. Primero vence, primero sale");
await esperaError("Despachar más de lo que hay (L-0001 tiene 150 kg)", "POST", "despachos/records",
  { lote: L1.id, punto_venta: puntos[0].id, cantidad_kg: 151 });
await esperaError("Despachar L-0002 mientras L-0001 (mismo producto) vence antes", "POST", "despachos/records",
  { lote: L2.id, punto_venta: puntos[0].id, cantidad_kg: 10 });
await esperaError("Despachar un lote vencido (L-0003)", "POST", "despachos/records",
  { lote: L3.id, punto_venta: puntos[0].id, cantidad_kg: 10 });
await esperaError("Despachar un lote que no está aceptado", "POST", "despachos/records",
  { lote: L10.id, punto_venta: puntos[0].id, cantidad_kg: 10 });

const carrera = await Promise.all(
  [0, 1, 2, 3, 4].map(() => pedir("POST", "despachos/records", { lote: L4.id, punto_venta: puntos[1].id, cantidad_kg: 100 }))
);
const aceptados = carrera.filter((r) => r.status === 200).length;
comprobar(`5 despachos simultáneos de 100 kg sobre 300 kg: se aceptan ${aceptados}`, aceptados === 3);
comprobar("…y la existencia queda en 0, nunca negativa", (await vlote(L4.id)).existencia === 0);

const desp = (await pedir("GET", "despachos/records?perPage=1")).datos.items[0];
await esperaError("Editar un despacho", "PATCH", `despachos/records/${desp.id}`, { cantidad_kg: 1 }, 403);
await esperaError("Borrar un despacho", "DELETE", `despachos/records/${desp.id}`, null, 403);

console.log("\n5. Pagos");
await esperaError("Pagar más que el saldo (Juan debe 11 350)", "POST", "pagos/records", { productor: juan.id, monto: 11351 });
const pagosCarrera = await Promise.all(
  [0, 1].map(() => pedir("POST", "pagos/records", { productor: roberto.id, monto: 1500 }))
);
const pagosOk = pagosCarrera.filter((r) => r.status === 200).length;
comprobar(`2 pagos simultáneos de 1 500 con saldo 2 000: se acepta ${pagosOk}`, pagosOk === 1);
const pago = (await pedir("GET", "pagos/records?perPage=1")).datos.items[0];
await esperaError("Editar un pago", "PATCH", `pagos/records/${pago.id}`, { monto: 1 }, 403);
await esperaError("Borrar un pago", "DELETE", `pagos/records/${pago.id}`, null, 403);

console.log("\nNo se borra lo que tiene historial");
await esperaError("Borrar un lote", "DELETE", `lotes/records/${L10.id}`, null, 403);
await esperaError("Borrar un productor con lotes", "DELETE", `productores/records/${juan.id}`);
await esperaError("Borrar un producto con lotes", "DELETE", `productos/records/${tomate}`);

console.log(`\nResultado: ${ok} comprobaciones correctas, ${fallos} fallidas.`);
console.log("Recuerda recargar los datos: ./pocketbase seed\n");
process.exit(fallos ? 1 : 0);
