/// <reference path="../../pb_data/types.d.ts" />

// Datos de prueba de AgroAcopio. Las fechas se calculan a partir de "ahora",
// así que al volver a sembrar (./pocketbase seed) quedan frescas.

function sembrar(app) {
  // Momento relativo a hoy: dias(-2, 9) = hace 2 días a las 9:00 (hora local).
  const dias = (n, hora) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    if (hora !== undefined) d.setHours(hora, 0, 0, 0);
    return d.toISOString().replace("T", " ");
  };
  const mediodia = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const p = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 12:00:00.000Z`;
  };

  app.store().set("sembrando", true);
  try {
    app.runInTransaction((tx) => {
      for (const t of ["eventos", "despachos", "pagos", "lotes", "productores", "productos", "puntos_venta"]) {
        tx.db().newQuery(`DELETE FROM ${t}`).execute();
      }

      const crear = (coleccion, datos) => {
        const r = new Record(tx.findCollectionByNameOrId(coleccion));
        for (const k in datos) r.set(k, datos[k]);
        tx.save(r);
        return r;
      };

      // ---- productos (vidas útiles 3, 5, 10 y 30 días) ----
      const yuca = crear("productos", { nombre: "Yuca", precio_kg: 25, vida_util_dias: 3 });
      const tomate = crear("productos", { nombre: "Tomate", precio_kg: 60, vida_util_dias: 5 });
      const platano = crear("productos", { nombre: "Plátano burro", precio_kg: 45, vida_util_dias: 10 });
      const calabaza = crear("productos", { nombre: "Calabaza", precio_kg: 30, vida_util_dias: 30 });

      // ---- productores (Yaimara no tiene lotes) ----
      const p = (n, nombre, telefono, localidad) =>
        crear("productores", { codigo: "P-000" + n, nombre, telefono, localidad });
      const juan = p(1, "Juan Pérez Rodríguez", "53124587", "Consolación del Sur");
      const maria = p(2, "María Elena Díaz", "54236981", "San Juan y Martínez");
      const roberto = p(3, "Roberto Hernández Cruz", "55871203", "Viñales");
      const ana = p(4, "Ana Gómez Valdés", "56340129", "Los Palacios");
      const luis = p(5, "Luis Alberto Martínez", "58903456", "Minas de Matahambre");
      p(6, "Yaimara Suárez León", "52617734", "Pinar del Río");

      // ---- puntos de venta ----
      const marti = crear("puntos_venta", { nombre: "Mercado de la calle Martí", direccion: "Martí y Rafael Morales, Pinar del Río" });
      const cruz = crear("puntos_venta", { nombre: "Placita de Hermanos Cruz", direccion: "Reparto Hermanos Cruz, Pinar del Río" });
      const coloma = crear("puntos_venta", { nombre: "Punto de venta La Coloma", direccion: "Calle Real, La Coloma" });

      // ---- lotes ----
      // hist: lista de [etapa, fecha, detalle] que se convierte en eventos.
      let n = 0;
      const lote = (datos, hist) => {
        n += 1;
        const r = crear("lotes", Object.assign({ codigo: "L-" + String(n).padStart(4, "0") }, datos));
        let de = "";
        for (const [a, fecha, detalle] of hist) {
          const ev = new Record(tx.findCollectionByNameOrId("eventos"));
          ev.set("lote", r.id);
          ev.set("de", de);
          ev.set("a", a);
          ev.set("fecha", fecha);
          ev.set("detalle", detalle);
          tx.save(ev);
          de = a;
        }
        return r;
      };
      const pesaje = (b, t) => `Pesaje: ${b} kg brutos − ${t} kg de recipiente = ${b - t} kg netos`;

      // Aceptado (dos tomates con vencimientos distintos para probar el que vence primero)
      const l1 = lote(
        { productor: juan.id, producto: tomate.id, cantidad_estimada_kg: 400, fecha_prevista: mediodia(-4),
          estado: "aceptado", peso_bruto_kg: 420, peso_recipiente_kg: 20, fecha_recepcion: dias(-4, 8),
          calidad: "A", precio_kg: 60 },
        [["anunciado", dias(-5, 16), "Entrega anunciada"],
         ["recibido", dias(-4, 8), pesaje(420, 20)],
         ["en_control", dias(-4, 9), "Comienza la revisión de calidad"],
         ["aceptado", dias(-4, 10), "Calidad A · precio 60 por kg"]]
      );
      lote(
        { productor: maria.id, producto: tomate.id, cantidad_estimada_kg: 300, fecha_prevista: mediodia(-1),
          estado: "aceptado", peso_bruto_kg: 310, peso_recipiente_kg: 10, fecha_recepcion: dias(-1, 8),
          calidad: "B", precio_kg: 60 },
        [["anunciado", dias(-3, 11), "Entrega anunciada"],
         ["recibido", dias(-1, 8), pesaje(310, 10)],
         ["en_control", dias(-1, 9), "Comienza la revisión de calidad"],
         ["aceptado", dias(-1, 11), "Calidad B · precio 60 por kg"]]
      );
      // Aceptado y ya vencido (yuca, 3 días de vida útil)
      lote(
        { productor: roberto.id, producto: yuca.id, cantidad_estimada_kg: 200, fecha_prevista: mediodia(-5),
          estado: "aceptado", peso_bruto_kg: 215, peso_recipiente_kg: 15, fecha_recepcion: dias(-5, 9),
          calidad: "C", precio_kg: 25 },
        [["anunciado", dias(-6, 14), "Entrega anunciada"],
         ["recibido", dias(-5, 9), pesaje(215, 15)],
         ["en_control", dias(-5, 10), "Comienza la revisión de calidad"],
         ["aceptado", dias(-5, 12), "Calidad C · precio 25 por kg"]]
      );
      const l4 = lote(
        { productor: ana.id, producto: platano.id, cantidad_estimada_kg: 500, fecha_prevista: mediodia(-3),
          estado: "aceptado", peso_bruto_kg: 530, peso_recipiente_kg: 30, fecha_recepcion: dias(-3, 8),
          calidad: "A", precio_kg: 45 },
        [["anunciado", dias(-4, 15), "Entrega anunciada"],
         ["recibido", dias(-3, 8), pesaje(530, 30)],
         ["en_control", dias(-3, 9), "Comienza la revisión de calidad"],
         ["aceptado", dias(-3, 10), "Calidad A · precio 45 por kg"]]
      );
      lote(
        { productor: juan.id, producto: calabaza.id, cantidad_estimada_kg: 350, fecha_prevista: mediodia(-10),
          estado: "aceptado", peso_bruto_kg: 370, peso_recipiente_kg: 20, fecha_recepcion: dias(-10, 8),
          calidad: "B", precio_kg: 30 },
        [["anunciado", dias(-11, 10), "Entrega anunciada"],
         ["recibido", dias(-10, 8), pesaje(370, 20)],
         ["en_control", dias(-10, 9), "Comienza la revisión de calidad"],
         ["aceptado", dias(-10, 10), "Calidad B · precio 30 por kg"]]
      );
      const l6 = lote(
        { productor: luis.id, producto: platano.id, cantidad_estimada_kg: 250, fecha_prevista: mediodia(-6),
          estado: "aceptado", peso_bruto_kg: 265, peso_recipiente_kg: 15, fecha_recepcion: dias(-6, 8),
          calidad: "A", precio_kg: 45 },
        [["anunciado", dias(-7, 9), "Entrega anunciada"],
         ["recibido", dias(-6, 8), pesaje(265, 15)],
         ["en_control", dias(-6, 9), "Comienza la revisión de calidad"],
         ["aceptado", dias(-6, 10), "Calidad A · precio 45 por kg"]]
      );
      // Rechazado
      lote(
        { productor: roberto.id, producto: tomate.id, cantidad_estimada_kg: 180, fecha_prevista: mediodia(-2),
          estado: "rechazado", peso_bruto_kg: 190, peso_recipiente_kg: 12, fecha_recepcion: dias(-2, 9),
          motivo_rechazo: "Más del 30 % de los tomates con daño de plagas" },
        [["anunciado", dias(-3, 17), "Entrega anunciada"],
         ["recibido", dias(-2, 9), pesaje(190, 12)],
         ["en_control", dias(-2, 10), "Comienza la revisión de calidad"],
         ["rechazado", dias(-2, 11), "Motivo: Más del 30 % de los tomates con daño de plagas"]]
      );
      // En control
      lote(
        { productor: maria.id, producto: yuca.id, cantidad_estimada_kg: 220, fecha_prevista: mediodia(0),
          estado: "en_control", peso_bruto_kg: 236, peso_recipiente_kg: 16, fecha_recepcion: dias(0, 7) },
        [["anunciado", dias(-2, 13), "Entrega anunciada"],
         ["recibido", dias(0, 7), pesaje(236, 16)],
         ["en_control", dias(0, 8), "Comienza la revisión de calidad"]]
      );
      // Recibido
      lote(
        { productor: ana.id, producto: calabaza.id, cantidad_estimada_kg: 400, fecha_prevista: mediodia(0),
          estado: "recibido", peso_bruto_kg: 418, peso_recipiente_kg: 22, fecha_recepcion: dias(0, 7) },
        [["anunciado", dias(-1, 16), "Entrega anunciada"],
         ["recibido", dias(0, 7), pesaje(418, 22)]]
      );
      // Anunciados
      lote(
        { productor: luis.id, producto: tomate.id, cantidad_estimada_kg: 260, fecha_prevista: mediodia(1), estado: "anunciado" },
        [["anunciado", dias(0, 6), "Entrega anunciada"]]
      );
      lote(
        { productor: juan.id, producto: platano.id, cantidad_estimada_kg: 600, fecha_prevista: mediodia(2), estado: "anunciado" },
        [["anunciado", dias(0, 6), "Entrega anunciada"]]
      );
      // Cancelado
      lote(
        { productor: maria.id, producto: calabaza.id, cantidad_estimada_kg: 150, fecha_prevista: mediodia(-1), estado: "cancelado" },
        [["anunciado", dias(-4, 10), "Entrega anunciada"],
         ["cancelado", dias(-3, 18), "Anuncio cancelado a petición del productor"]]
      );

      // ---- despachos (parciales en L-0001, total en L-0006, a varios puntos) ----
      crear("despachos", { lote: l1.id, punto_venta: marti.id, cantidad_kg: 150 });
      crear("despachos", { lote: l1.id, punto_venta: cruz.id, cantidad_kg: 100 });
      crear("despachos", { lote: l4.id, punto_venta: coloma.id, cantidad_kg: 200 });
      crear("despachos", { lote: l6.id, punto_venta: marti.id, cantidad_kg: 250 });

      // ---- pagos ----
      // Luis queda en saldo cero (11 250 acreditado); Juan, María y Ana con saldo pendiente.
      crear("pagos", { productor: luis.id, monto: 5000, nota: "Primer pago parcial" });
      crear("pagos", { productor: luis.id, monto: 6250, nota: "Liquidación del lote L-0006" });
      crear("pagos", { productor: juan.id, monto: 20000, nota: "Pago parcial" });
      crear("pagos", { productor: maria.id, monto: 6000, nota: "Adelanto" });
      crear("pagos", { productor: ana.id, monto: 10000, nota: "Pago parcial" });
    });
  } finally {
    app.store().remove("sembrando");
  }
}

module.exports = { sembrar };
