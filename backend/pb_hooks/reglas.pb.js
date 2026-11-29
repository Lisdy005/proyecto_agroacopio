/// <reference path="../pb_data/types.d.ts" />

// Hooks que conectan las reglas (lib/reglas.js) con cada colección.
// Se usan los hooks "Execute": corren dentro de la transacción de escritura,
// justo antes de guardar (e.next()), con e.app apuntando a esa transacción.

// ---------- una transacción por petición ----------
// Cada creación o edición que llega por la API se guarda dentro de una
// transacción explícita. PocketBase tiene una sola conexión de escritura, así
// que dos transacciones nunca corren a la vez: la segunda empieza cuando la
// primera terminó, y sus validaciones ven los datos ya actualizados.
// Dentro de tx.save() se disparan los hooks "Execute" de abajo con e.app = tx.
onRecordCreateRequest((e) => {
  e.app.runInTransaction((tx) => tx.save(e.record));
  return e.json(200, e.record);
}, "lotes", "productores", "despachos", "pagos");

onRecordUpdateRequest((e) => {
  e.app.runInTransaction((tx) => tx.save(e.record));
  return e.json(200, e.record);
}, "lotes", "productores");

// ---------- lotes ----------
onRecordCreateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (R.sembrando(e.app)) return e.next();

  R.validarLoteNuevo(e.app, e.record);
  e.record.set("estado", "anunciado");
  e.record.set("codigo", R.siguienteCodigo(e.app, "lotes", "L-"));
  e.next();
  R.registrarEvento(e.app, e.record.id, "", "anunciado", "Entrega anunciada");
}, "lotes");

onRecordUpdateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (R.sembrando(e.app)) return e.next();

  const cambio = R.validarCambioLote(e.app, e.record);
  e.next();
  R.registrarEvento(e.app, e.record.id, cambio.de, cambio.a, cambio.detalle);
}, "lotes");

// ---------- productores: el código lo pone el servidor ----------
onRecordCreateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (R.sembrando(e.app)) return e.next();
  if (e.record.getString("codigo") !== "") {
    throw R.error("El código del productor lo genera el servidor; no se puede enviar.", "codigo");
  }
  e.record.set("codigo", R.siguienteCodigo(e.app, "productores", "P-"));
  e.next();
}, "productores");

onRecordUpdateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (e.record.getString("codigo") !== e.record.original().getString("codigo")) {
    throw R.error("El código del productor no se puede cambiar.", "codigo");
  }
  e.next();
}, "productores");

// ---------- despachos y pagos ----------
onRecordCreateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (!R.sembrando(e.app)) R.validarDespacho(e.app, e.record);
  e.next();
}, "despachos");

onRecordCreateExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  if (!R.sembrando(e.app)) R.validarPago(e.app, e.record);
  e.next();
}, "pagos");

// ---------- no se borra lo que tiene historial ----------
onRecordDeleteExecute((e) => {
  const R = require(`${__hooks}/lib/reglas.js`);
  const dependencias = {
    productores: [["lotes", "productor", "lotes"], ["pagos", "productor", "pagos"]],
    productos: [["lotes", "producto", "lotes"]],
    puntos_venta: [["despachos", "punto_venta", "despachos"]],
  }[e.record.collection().name] || [];

  for (const [coleccion, campo, nombre] of dependencias) {
    const n = e.app.countRecords(coleccion, $dbx.hashExp({ [campo]: e.record.id }));
    if (n > 0) {
      throw R.error(`No se puede borrar: tiene ${n} ${nombre} asociados y el historial se conserva siempre.`);
    }
  }
  e.next();
}, "productores", "productos", "puntos_venta");
