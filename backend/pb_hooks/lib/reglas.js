/// <reference path="../../pb_data/types.d.ts" />

// Reglas del centro de acopio.
// Todo lo que está aquí se ejecuta DENTRO de la transacción de escritura de
// PocketBase. SQLite solo admite un escritor a la vez, así que dos peticiones
// simultáneas nunca leen la misma existencia o el mismo saldo: la segunda
// espera a que termine la primera y ve el dato ya actualizado.

// Cambios de etapa permitidos (y ninguno más).
const TRANSICIONES = {
  anunciado: ["recibido", "cancelado"],
  recibido: ["en_control"],
  en_control: ["aceptado", "rechazado"],
  aceptado: [],
  rechazado: [],
  cancelado: [],
};

// Qué campos puede enviar el cliente en cada cambio de etapa.
const CAMPOS_POR_CAMBIO = {
  "anunciado>recibido": ["peso_bruto_kg", "peso_recipiente_kg"],
  "recibido>en_control": [],
  "en_control>aceptado": ["calidad"],
  "en_control>rechazado": ["motivo_rechazo"],
  "anunciado>cancelado": [],
};

const CAMPOS_LOTE = [
  "codigo", "productor", "producto", "cantidad_estimada_kg", "fecha_prevista",
  "fotos", "estado", "peso_bruto_kg", "peso_recipiente_kg", "fecha_recepcion",
  "calidad", "precio_kg", "motivo_rechazo",
];

const NOMBRE_ETAPA = {
  anunciado: "anunciado", recibido: "recibido", en_control: "en control",
  aceptado: "aceptado", rechazado: "rechazado", cancelado: "cancelado",
};

const EPS = 0.001; // tolerancia para comparar números con decimales

// Error 400 con mensaje general y, opcionalmente, el campo culpable.
function error(mensaje, campo) {
  const data = {};
  if (campo) data[campo] = new ValidationError("regla_del_centro", mensaje);
  return new BadRequestError(mensaje, data);
}

// Durante la carga de datos de prueba se saltan las validaciones.
function sembrando(app) {
  return app.store().get("sembrando") === true;
}

function hoyLocal() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Próximo código correlativo: P-0001, L-0001...
function siguienteCodigo(app, coleccion, prefijo) {
  const fila = new DynamicModel({ n: 0 });
  app.db()
    .newQuery(
      `SELECT COALESCE(MAX(CAST(substr(codigo, ${prefijo.length + 1}) AS INTEGER)), 0) AS n
       FROM ${coleccion} WHERE codigo LIKE {:pre}`
    )
    .bind({ pre: prefijo + "%" })
    .one(fila);
  return prefijo + String(fila.n + 1).padStart(4, "0");
}

function registrarEvento(app, loteId, de, a, detalle, fecha) {
  const col = app.findCollectionByNameOrId("eventos");
  const ev = new Record(col);
  ev.set("lote", loteId);
  ev.set("de", de || "");
  ev.set("a", a);
  ev.set("fecha", fecha || new DateTime());
  ev.set("detalle", detalle || "");
  app.save(ev);
}

// Valores calculados de un lote (vista v_lotes: una sola fuente de fórmulas).
function calculosLote(app, loteId) {
  return app.findRecordById("v_lotes", loteId);
}

// ---------------- lotes: creación ----------------
function validarLoteNuevo(app, r) {
  if (r.getString("codigo") !== "") {
    throw error("El código del lote lo genera el servidor; no se puede enviar.", "codigo");
  }
  const estado = r.getString("estado");
  if (estado !== "" && estado !== "anunciado") {
    throw error("Un lote siempre nace en la etapa anunciado.", "estado");
  }
  for (const campo of ["peso_bruto_kg", "peso_recipiente_kg", "precio_kg"]) {
    if (r.getFloat(campo) !== 0) {
      throw error(`El campo ${campo} no se puede fijar al anunciar un lote.`, campo);
    }
  }
  for (const campo of ["calidad", "motivo_rechazo", "fecha_recepcion"]) {
    if (r.getString(campo) !== "") {
      throw error(`El campo ${campo} no se puede fijar al anunciar un lote.`, campo);
    }
  }
  if (!(r.getFloat("cantidad_estimada_kg") > 0)) {
    throw error("La cantidad estimada debe ser mayor que cero.", "cantidad_estimada_kg");
  }
  const fecha = r.getString("fecha_prevista").slice(0, 10);
  if (fecha === "" || fecha < hoyLocal()) {
    throw error("La fecha prevista de llegada no puede ser anterior a hoy.", "fecha_prevista");
  }
}

// ---------------- lotes: cambios ----------------
// Devuelve { de, a, detalle } si el cambio es válido; si no, lanza un error 400.
function validarCambioLote(app, r) {
  const o = r.original();
  const de = o.getString("estado");
  const a = r.getString("estado");

  const cambiados = CAMPOS_LOTE.filter((c) =>
    c === "fotos"
      ? JSON.stringify(o.getStringSlice(c)) !== JSON.stringify(r.getStringSlice(c))
      : o.getString(c) !== r.getString(c)
  );

  if (de === a) {
    if (cambiados.length === 0) throw error("No hay ningún cambio que guardar.");
    throw error(
      `Un lote solo cambia avanzando de etapa. No se puede modificar: ${cambiados.join(", ")}.`,
      cambiados[0]
    );
  }

  if (!(TRANSICIONES[de] || []).includes(a)) {
    if ((TRANSICIONES[de] || []).length === 0) {
      throw error(`El lote está ${NOMBRE_ETAPA[de]}: es una etapa final y no cambia más.`, "estado");
    }
    throw error(
      `No se puede pasar de ${NOMBRE_ETAPA[de]} a ${NOMBRE_ETAPA[a] || a}. ` +
        `Desde ${NOMBRE_ETAPA[de]} solo se puede pasar a: ${TRANSICIONES[de].map((x) => NOMBRE_ETAPA[x]).join(" o ")}.`,
      "estado"
    );
  }

  const permitidos = CAMPOS_POR_CAMBIO[`${de}>${a}`].concat(["estado"]);
  const prohibido = cambiados.find((c) => !permitidos.includes(c));
  if (prohibido) {
    throw error(`El campo ${prohibido} no se puede modificar al pasar a ${NOMBRE_ETAPA[a]}.`, prohibido);
  }

  let detalle = "";

  if (a === "recibido") {
    const bruto = r.getFloat("peso_bruto_kg");
    const recipiente = r.getFloat("peso_recipiente_kg");
    if (!(bruto > 0)) throw error("Hay que registrar el peso bruto.", "peso_bruto_kg");
    if (recipiente < 0) throw error("El peso del recipiente no puede ser negativo.", "peso_recipiente_kg");
    if (recipiente > bruto) {
      throw error("El peso del recipiente no puede ser mayor que el peso bruto.", "peso_recipiente_kg");
    }
    if (!(bruto - recipiente > 0)) throw error("El peso neto debe ser mayor que cero.", "peso_recipiente_kg");
    r.set("fecha_recepcion", new DateTime()); // la fija el servidor
    detalle = `Pesaje: ${bruto} kg brutos − ${recipiente} kg de recipiente = ${Math.round((bruto - recipiente) * 100) / 100} kg netos`;
  }

  if (a === "en_control") detalle = "Comienza la revisión de calidad";

  if (a === "aceptado") {
    const calidad = r.getString("calidad");
    if (!["A", "B", "C"].includes(calidad)) throw error("Hay que asignar la calidad: A, B o C.", "calidad");
    const producto = app.findRecordById("productos", r.getString("producto"));
    r.set("precio_kg", producto.getFloat("precio_kg")); // se copia y queda congelado
    detalle = `Calidad ${calidad} · precio ${producto.getFloat("precio_kg")} por kg`;
  }

  if (a === "rechazado") {
    const motivo = r.getString("motivo_rechazo").trim();
    if (motivo.length < 3) throw error("Un lote rechazado necesita un motivo.", "motivo_rechazo");
    r.set("motivo_rechazo", motivo);
    detalle = `Motivo: ${motivo}`;
  }

  if (a === "cancelado") detalle = "Anuncio cancelado a petición del productor";

  return { de, a, detalle };
}

// ---------------- despachos ----------------
function validarDespacho(app, r) {
  const cantidad = r.getFloat("cantidad_kg");
  if (!(cantidad > 0)) throw error("La cantidad a despachar debe ser mayor que cero.", "cantidad_kg");

  const loteId = r.getString("lote");
  let v;
  try {
    v = calculosLote(app, loteId);
  } catch (_) {
    throw error("El lote indicado no existe.", "lote");
  }
  if (v.getString("estado") !== "aceptado") {
    throw error(`Solo se despachan lotes aceptados. El lote ${v.getString("codigo")} está ${NOMBRE_ETAPA[v.getString("estado")]}.`, "lote");
  }
  if (v.getInt("vencido") === 1) {
    throw error(`El lote ${v.getString("codigo")} está vencido y no se puede despachar.`, "lote");
  }
  const existencia = v.getFloat("existencia");
  if (cantidad > existencia + EPS) {
    throw error(
      `El lote ${v.getString("codigo")} solo tiene ${existencia} kg en existencia; no se pueden despachar ${cantidad} kg.`,
      "cantidad_kg"
    );
  }

  // Primero vence, primero sale.
  const anteriores = app.findRecordsByFilter(
    "v_lotes",
    "producto = {:producto} && estado = 'aceptado' && existencia > 0 && vencido = 0 && vencimiento < {:venc} && id != {:id}",
    "vencimiento",
    1,
    0,
    { producto: v.getString("producto"), venc: v.getString("vencimiento"), id: loteId }
  );
  if (anteriores.length > 0) {
    const otro = anteriores[0];
    throw error(
      `Primero vence, primero sale: antes hay que despachar el lote ${otro.getString("codigo")}, que vence antes.`,
      "lote"
    );
  }
}

// ---------------- pagos ----------------
function validarPago(app, r) {
  const monto = r.getFloat("monto");
  if (!(monto > 0)) throw error("El monto del pago debe ser mayor que cero.", "monto");
  let cuenta;
  try {
    cuenta = app.findRecordById("v_cuentas", r.getString("productor"));
  } catch (_) {
    throw error("El productor indicado no existe.", "productor");
  }
  const saldo = cuenta.getFloat("saldo");
  if (monto > saldo + EPS) {
    throw error(`El pago no puede superar el saldo pendiente del productor (${saldo}).`, "monto");
  }
}

module.exports = {
  error,
  sembrando,
  siguienteCodigo,
  registrarEvento,
  validarLoteNuevo,
  validarCambioLote,
  validarDespacho,
  validarPago,
};
