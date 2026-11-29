import { Link } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { ETAPAS, POR_VENCER_DIAS, diaLargo, diasHasta, dinero, fechaCalendario, kg, textoVencimiento } from '../lib/formato'
import Sello from '../componentes/Sello'
import { Cargando, ErrorCarga, Vacio } from '../componentes/comunes'

// Visión de conjunto: la página del día en la libreta.
export default function Resumen() {
  const { datos, error, refrescar } = useDatos(
    async () => {
      const [lotes, inventario, cuentas] = await Promise.all([
        pb.collection('v_lotes').getFullList({ sort: 'vencimiento' }),
        pb.collection('v_inventario').getFullList({ sort: '-existencia' }),
        pb.collection('v_cuentas').getFullList({ sort: '-saldo' }),
      ])
      return { lotes, inventario, cuentas }
    },
    ['lotes', 'despachos', 'pagos', 'productos', 'productores'],
  )

  if (error) return <ErrorCarga error={error} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  const { lotes, inventario, cuentas } = datos
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e.id, lotes.filter((l) => l.estado === e.id).length]))
  const enAlmacen = lotes.filter((l) => l.estado === 'aceptado' && l.existencia > 0)
  const porVencer = enAlmacen.filter((l) => !l.vencido && diasHasta(l.vencimiento) <= POR_VENCER_DIAS)
  const vencidos = enAlmacen.filter((l) => l.vencido)
  const esperando = lotes
    .filter((l) => l.estado === 'anunciado')
    .sort((a, b) => a.fecha_prevista.localeCompare(b.fecha_prevista))
  const deuda = cuentas.reduce((s, c) => s + Math.max(c.saldo, 0), 0)
  const deudores = cuentas.filter((c) => c.saldo > 0)
  const maxKg = Math.max(1, ...inventario.map((p) => p.existencia))

  return (
    <>
      <header className="dia">
        <h1 className="dia__fecha">{diaLargo()}</h1>
        <p className="dia__resumen">
          {esperando.length === 0
            ? 'No hay entregas anunciadas.'
            : `${esperando.length} ${esperando.length === 1 ? 'entrega anunciada' : 'entregas anunciadas'} por llegar.`}{' '}
          {porVencer.length + vencidos.length > 0 &&
            `${porVencer.length + vencidos.length} ${porVencer.length + vencidos.length === 1 ? 'lote necesita' : 'lotes necesitan'} salida pronto.`}
        </p>
      </header>

      <section className="resumen-etapas" aria-labelledby="t-etapas">
        <h2 id="t-etapas">Lotes por etapa</h2>
        <ul>
          {ETAPAS.map((e) => (
            <li key={e.id}>
              <Link to={`/lotes?etapa=${e.id}`} className="etapa-cuenta">
                <span className="etapa-cuenta__n">{porEtapa[e.id]}</span>
                <Sello estado={e.id} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="resumen-columnas">
        <section aria-labelledby="t-deuda" className="bloque">
          <h2 id="t-deuda">Deuda con los productores</h2>
          <p className="cifra-grande">{dinero(deuda)}</p>
          {deudores.length > 0 ? (
            <ul className="lista-libro">
              {deudores.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link to={`/productores/${c.id}`}>{c.nombre}</Link>
                  <span className="num">{dinero(c.saldo)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>Todo está pagado.</Vacio>
          )}
        </section>

        <section aria-labelledby="t-vencer" className="bloque">
          <h2 id="t-vencer">Lotes por vencer</h2>
          {porVencer.length + vencidos.length === 0 ? (
            <Vacio>Nada vence en los próximos {POR_VENCER_DIAS} días.</Vacio>
          ) : (
            <ul className="lista-libro">
              {[...vencidos, ...porVencer].map((l) => (
                <li key={l.id}>
                  <Link to={`/lotes/${l.id}`} className="codigo">{l.codigo}</Link>
                  <span>{kg(l.existencia)} de {l.producto_nombre.toLowerCase()}</span>
                  <span className={`marca ${l.vencido ? 'marca--roja' : 'marca--ambar'}`}>{textoVencimiento(l.vencimiento)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="t-kilos" className="bloque">
          <h2 id="t-kilos">Kilos en almacén</h2>
          <ul className="barras">
            {inventario.map((p) => (
              <li key={p.id}>
                <span className="barras__nombre">{p.nombre}</span>
                <span className="barras__pista" aria-hidden="true">
                  <span className="barras__vigente" style={{ width: `${(p.existencia_vigente / maxKg) * 100}%` }} />
                  <span className="barras__vencido" style={{ width: `${((p.existencia - p.existencia_vigente) / maxKg) * 100}%` }} />
                </span>
                <span className="num">{kg(p.existencia)}</span>
              </li>
            ))}
          </ul>
          {inventario.some((p) => p.existencia > p.existencia_vigente) && (
            <p className="nota"><span className="muestra muestra--vencido" /> parte vencida, no se puede despachar</p>
          )}
          <Link to="/inventario" className="enlace-seccion">Ver el inventario por lote</Link>
        </section>

        <section aria-labelledby="t-esperando" className="bloque">
          <h2 id="t-esperando">Por llegar</h2>
          {esperando.length === 0 ? (
            <Vacio>Ninguna entrega anunciada.</Vacio>
          ) : (
            <ul className="lista-libro">
              {esperando.map((l) => (
                <li key={l.id}>
                  <Link to={`/lotes/${l.id}`} className="codigo">{l.codigo}</Link>
                  <span>{l.productor_nombre} trae unos {kg(l.cantidad_estimada_kg)} de {l.producto_nombre.toLowerCase()}</span>
                  <span className="tenue">{fechaCalendario(l.fecha_prevista)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
