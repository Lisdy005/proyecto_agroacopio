import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { fechaHora, kg, textoVencimiento } from '../lib/formato'
import { Campo, Cargando, Encabezado, ErrorCarga, MensajeError, Vacio } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

// Despachos a los puntos de venta: formulario y registro de lo que salió.
export default function Despachos() {
  const [params, setParams] = useSearchParams()
  const producto = params.get('producto') || ''
  const loteElegido = params.get('lote') || ''
  const [error, setError] = useState(null)
  const { mostrarExito, avisoExito } = useExito()
  const [enviando, setEnviando] = useState(false)

  const { datos, error: errorCarga, refrescar, recientes } = useDatos(
    async () => {
      const [productos, puntos, lotes, despachos] = await Promise.all([
        pb.collection('productos').getFullList({ sort: 'nombre' }),
        pb.collection('puntos_venta').getFullList({ sort: 'nombre' }),
        pb.collection('v_lotes').getFullList({ filter: "estado = 'aceptado' && existencia > 0", sort: 'vencimiento' }),
        pb.collection('despachos').getList(1, 40, { sort: '-fecha', expand: 'lote,lote.producto,punto_venta' }),
      ])
      return { productos, puntos, lotes, despachos: despachos.items }
    },
    ['lotes', 'despachos', 'productos', 'puntos_venta'],
  )

  if (errorCarga) return <ErrorCarga error={errorCarga} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  const lotesProducto = datos.lotes.filter((l) => l.producto === producto)
  const siguiente = lotesProducto.find((l) => !l.vencido)
  const lote = lotesProducto.find((l) => l.id === loteElegido) || siguiente

  const elegir = (clave, valor) => {
    const p = new URLSearchParams(params)
    if (valor) p.set(clave, valor)
    else p.delete(clave)
    if (clave === 'producto') p.delete('lote')
    setParams(p, { replace: true })
    setError(null)
  }

  async function despachar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    setEnviando(true)
    setError(null)
    try {
      const d = await pb.collection('despachos').create({
        lote: lote?.id,
        punto_venta: form.get('punto'),
        cantidad_kg: Number(form.get('cantidad')),
      })
      mostrarExito(`Despacho registrado: ${kg(d.cantidad_kg)} del lote ${lote.codigo}.`)
      evento.target.reset()
    } catch (e) {
      setError(e)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <Encabezado titulo="Despachos" />

      <form className="formulario hoja-formulario" onSubmit={despachar} aria-labelledby="t-nuevo">
        <h2 id="t-nuevo">Registrar despacho</h2>
        <Campo etiqueta="Producto" id="d-producto">
          <select id="d-producto" value={producto} onChange={(e) => elegir('producto', e.target.value)} required>
            <option value="" disabled>Elige un producto</option>
            {datos.productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>

        {producto && (
          <fieldset className="elegir-lote">
            <legend>Lote del que sale</legend>
            {lotesProducto.length === 0 && <Vacio>No hay existencias de este producto.</Vacio>}
            {lotesProducto.map((l) => (
              <label key={l.id} className={`opcion-lote${l.vencido ? ' opcion-lote--vencido' : ''}`}>
                <input
                  type="radio"
                  name="lote"
                  value={l.id}
                  checked={lote?.id === l.id}
                  onChange={() => elegir('lote', l.id)}
                />
                <span className="codigo">{l.codigo}</span>
                <span>{kg(l.existencia)} de {l.productor_nombre}</span>
                <span className={l.vencido ? 'marca marca--roja' : 'tenue'}>{textoVencimiento(l.vencimiento)}</span>
                {l === siguiente && <span className="siguiente">Sale primero</span>}
              </label>
            ))}
          </fieldset>
        )}

        <div className="formulario__par">
          <Campo etiqueta="Punto de venta" id="punto">
            <select id="punto" name="punto" required defaultValue="">
              <option value="" disabled>Elige el destino</option>
              {datos.puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Cantidad (kg)" id="cantidad" ayuda={lote ? `Hay ${kg(lote.existencia)} en ${lote.codigo}.` : undefined}>
            <input id="cantidad" name="cantidad" type="number" min="0.01" step="0.01" inputMode="decimal" required />
          </Campo>
        </div>
        <MensajeError error={error} />
        {avisoExito}
        <div className="formulario__acciones">
          <button className="boton" disabled={enviando || !lote}>{enviando ? 'Despachando…' : 'Despachar'}</button>
        </div>
      </form>

      <section aria-labelledby="t-registro">
        <h2 id="t-registro">Últimos despachos</h2>
        {datos.despachos.length === 0 ? (
          <Vacio>Todavía no se ha despachado nada.</Vacio>
        ) : (
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Lote</th>
                  <th scope="col">Producto</th>
                  <th scope="col">Destino</th>
                  <th scope="col" className="num">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {datos.despachos.map((d) => (
                  <tr key={d.id} className={recientes.has(d.id) ? 'fila--fresca' : ''}>
                    <td>{fechaHora(d.fecha)}</td>
                    <td className="codigo"><Link to={`/lotes/${d.lote}`}>{d.expand?.lote?.codigo}</Link></td>
                    <td>{d.expand?.lote?.expand?.producto?.nombre}</td>
                    <td><Link to={`/puntos-venta/${d.punto_venta}`}>{d.expand?.punto_venta?.nombre}</Link></td>
                    <td className="num">{kg(d.cantidad_kg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
