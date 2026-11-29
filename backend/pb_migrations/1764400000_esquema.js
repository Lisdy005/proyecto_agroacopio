/// <reference path="../pb_data/types.d.ts" />

// Esquema completo de AgroAcopio.
// No hay autenticación: las reglas son "" (pública) o null (bloqueada).
// Lo que se bloquea aquí no lo puede hacer nadie por la API; solo el servidor
// (desde los hooks) escribe esas colecciones.

migrate((app) => {
  // ---------- productores ----------
  const productores = new Collection({
    type: "base",
    name: "productores",
    listRule: "", viewRule: "", createRule: "", updateRule: "", deleteRule: "",
    fields: [
      { name: "codigo", type: "text", max: 20 },
      { name: "nombre", type: "text", required: true, min: 3, max: 100 },
      { name: "telefono", type: "text", required: true, pattern: "^[0-9]{8}$" },
      { name: "localidad", type: "text", max: 100 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_productores_codigo ON productores (codigo)",
      "CREATE UNIQUE INDEX idx_productores_telefono ON productores (telefono)",
    ],
  });
  app.save(productores);

  // ---------- productos ----------
  const productos = new Collection({
    type: "base",
    name: "productos",
    listRule: "", viewRule: "", createRule: "", updateRule: "", deleteRule: "",
    fields: [
      { name: "nombre", type: "text", required: true, min: 2, max: 60 },
      { name: "precio_kg", type: "number", required: true, min: 0.01 },
      { name: "vida_util_dias", type: "number", required: true, min: 1, onlyInt: true },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_productos_nombre ON productos (nombre)"],
  });
  app.save(productos);

  // ---------- puntos de venta ----------
  const puntos = new Collection({
    type: "base",
    name: "puntos_venta",
    listRule: "", viewRule: "", createRule: "", updateRule: "", deleteRule: "",
    fields: [
      { name: "nombre", type: "text", required: true, min: 3, max: 100 },
      { name: "direccion", type: "text", max: 200 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_puntos_nombre ON puntos_venta (nombre)"],
  });
  app.save(puntos);

  // ---------- lotes ----------
  // deleteRule null: los lotes no se borran nunca.
  const lotes = new Collection({
    type: "base",
    name: "lotes",
    listRule: "", viewRule: "", createRule: "", updateRule: "", deleteRule: null,
    fields: [
      { name: "codigo", type: "text", max: 20 },
      { name: "productor", type: "relation", required: true, collectionId: productores.id, maxSelect: 1, cascadeDelete: false },
      { name: "producto", type: "relation", required: true, collectionId: productos.id, maxSelect: 1, cascadeDelete: false },
      { name: "cantidad_estimada_kg", type: "number", required: true, min: 0.01 },
      { name: "fecha_prevista", type: "date", required: true },
      {
        name: "fotos", type: "file", maxSelect: 3, maxSize: 5242880,
        mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["300x300", "800x0"],
      },
      {
        name: "estado", type: "select", maxSelect: 1,
        values: ["anunciado", "recibido", "en_control", "aceptado", "rechazado", "cancelado"],
      },
      { name: "peso_bruto_kg", type: "number", min: 0 },
      { name: "peso_recipiente_kg", type: "number", min: 0 },
      { name: "fecha_recepcion", type: "date" },
      { name: "calidad", type: "select", maxSelect: 1, values: ["A", "B", "C"] },
      { name: "precio_kg", type: "number", min: 0 },
      { name: "motivo_rechazo", type: "text", max: 500 },
      { name: "created", type: "autodate", onCreate: true },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_lotes_codigo ON lotes (codigo)",
      "CREATE INDEX idx_lotes_estado ON lotes (estado)",
    ],
  });
  app.save(lotes);

  // ---------- eventos (historial) ----------
  // Solo lectura por la API. Los escribe el servidor al validar cada cambio.
  const eventos = new Collection({
    type: "base",
    name: "eventos",
    listRule: "", viewRule: "", createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "lote", type: "relation", required: true, collectionId: lotes.id, maxSelect: 1, cascadeDelete: false },
      { name: "de", type: "text", max: 20 },
      { name: "a", type: "text", required: true, max: 20 },
      { name: "fecha", type: "date", required: true },
      { name: "detalle", type: "text", max: 500 },
    ],
    indexes: ["CREATE INDEX idx_eventos_lote ON eventos (lote)"],
  });
  app.save(eventos);

  // ---------- despachos ----------
  const despachos = new Collection({
    type: "base",
    name: "despachos",
    listRule: "", viewRule: "", createRule: "", updateRule: null, deleteRule: null,
    fields: [
      { name: "lote", type: "relation", required: true, collectionId: lotes.id, maxSelect: 1, cascadeDelete: false },
      { name: "punto_venta", type: "relation", required: true, collectionId: puntos.id, maxSelect: 1, cascadeDelete: false },
      { name: "cantidad_kg", type: "number", required: true, min: 0.01 },
      { name: "fecha", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_despachos_lote ON despachos (lote)"],
  });
  app.save(despachos);

  // ---------- pagos ----------
  const pagos = new Collection({
    type: "base",
    name: "pagos",
    listRule: "", viewRule: "", createRule: "", updateRule: null, deleteRule: null,
    fields: [
      { name: "productor", type: "relation", required: true, collectionId: productores.id, maxSelect: 1, cascadeDelete: false },
      { name: "monto", type: "number", required: true, min: 0.01 },
      { name: "nota", type: "text", max: 200 },
      { name: "fecha", type: "autodate", onCreate: true },
    ],
    indexes: ["CREATE INDEX idx_pagos_productor ON pagos (productor)"],
  });
  app.save(pagos);

  // ---------- vistas con los valores calculados ----------
  // Nada de esto se guarda: se calcula en cada consulta.
  // neto = bruto - recipiente · valor = neto * precio * factor(calidad)
  // vencimiento = recepción + vida útil · existencia = neto - despachado
  app.save(new Collection({
    type: "view",
    name: "v_lotes",
    listRule: "", viewRule: "",
    viewQuery: `
      SELECT
        l.id, l.codigo, l.estado, l.productor, l.producto, l.calidad, l.precio_kg,
        l.cantidad_estimada_kg, l.fecha_prevista, l.fecha_recepcion, l.motivo_rechazo,
        l.created, l.updated,
        pr.codigo AS productor_codigo, pr.nombre AS productor_nombre,
        po.nombre AS producto_nombre,
        CAST(CASE WHEN l.fecha_recepcion != '' THEN ROUND(l.peso_bruto_kg - l.peso_recipiente_kg, 2) ELSE 0 END AS REAL) AS peso_neto,
        CAST(CASE l.calidad WHEN 'A' THEN 1.0 WHEN 'B' THEN 0.7 WHEN 'C' THEN 0.4 ELSE 0 END AS REAL) AS factor,
        CAST(CASE WHEN l.estado = 'aceptado'
          THEN ROUND((l.peso_bruto_kg - l.peso_recipiente_kg) * l.precio_kg *
            (CASE l.calidad WHEN 'A' THEN 1.0 WHEN 'B' THEN 0.7 WHEN 'C' THEN 0.4 ELSE 0 END), 2)
          ELSE 0 END AS REAL) AS valor,
        CAST(COALESCE((SELECT SUM(d.cantidad_kg) FROM despachos d WHERE d.lote = l.id), 0) AS REAL) AS despachado,
        CAST(CASE WHEN l.estado = 'aceptado'
          THEN ROUND(l.peso_bruto_kg - l.peso_recipiente_kg
            - COALESCE((SELECT SUM(d.cantidad_kg) FROM despachos d WHERE d.lote = l.id), 0), 2)
          ELSE 0 END AS REAL) AS existencia,
        CAST(CASE WHEN l.fecha_recepcion != ''
          THEN strftime('%Y-%m-%d %H:%M:%fZ', l.fecha_recepcion, '+' || po.vida_util_dias || ' days')
          ELSE '' END AS TEXT) AS vencimiento,
        CAST(CASE WHEN l.fecha_recepcion != ''
          AND datetime(l.fecha_recepcion, '+' || po.vida_util_dias || ' days') <= datetime('now')
          THEN 1 ELSE 0 END AS INTEGER) AS vencido
      FROM lotes l
      JOIN productores pr ON pr.id = l.productor
      JOIN productos po ON po.id = l.producto
    `,
  }));

  app.save(new Collection({
    type: "view",
    name: "v_cuentas",
    listRule: "", viewRule: "",
    viewQuery: `
      SELECT
        p.id, p.codigo, p.nombre, p.telefono, p.localidad,
        CAST(COALESCE((SELECT SUM(v.valor) FROM v_lotes v WHERE v.productor = p.id), 0) AS REAL) AS acreditado,
        CAST(COALESCE((SELECT SUM(g.monto) FROM pagos g WHERE g.productor = p.id), 0) AS REAL) AS pagado,
        CAST(ROUND(
          COALESCE((SELECT SUM(v.valor) FROM v_lotes v WHERE v.productor = p.id), 0)
          - COALESCE((SELECT SUM(g.monto) FROM pagos g WHERE g.productor = p.id), 0), 2) AS REAL) AS saldo,
        CAST((SELECT COUNT(*) FROM lotes l WHERE l.productor = p.id) AS INTEGER) AS total_lotes
      FROM productores p
    `,
  }));

  app.save(new Collection({
    type: "view",
    name: "v_inventario",
    listRule: "", viewRule: "",
    viewQuery: `
      SELECT
        p.id, p.nombre, p.precio_kg, p.vida_util_dias,
        CAST(COALESCE((SELECT SUM(v.existencia) FROM v_lotes v
          WHERE v.producto = p.id AND v.estado = 'aceptado'), 0) AS REAL) AS existencia,
        CAST(COALESCE((SELECT SUM(v.existencia) FROM v_lotes v
          WHERE v.producto = p.id AND v.estado = 'aceptado' AND v.vencido = 0), 0) AS REAL) AS existencia_vigente,
        CAST((SELECT COUNT(*) FROM v_lotes v
          WHERE v.producto = p.id AND v.estado = 'aceptado' AND v.existencia > 0) AS INTEGER) AS lotes_con_existencia,
        CAST(COALESCE((SELECT MIN(v.vencimiento) FROM v_lotes v
          WHERE v.producto = p.id AND v.estado = 'aceptado' AND v.existencia > 0 AND v.vencido = 0), '') AS TEXT) AS proximo_vencimiento
      FROM productos p
    `,
  }));
}, (app) => {
  for (const n of ["v_inventario", "v_cuentas", "v_lotes", "pagos", "despachos", "eventos", "lotes", "puntos_venta", "productos", "productores"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  }
});
