import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { comillas, fechaHora, kg } from '../lib/formato'
import { Campo, Cargando, ErrorCarga, MensajeError, Vacio } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

// Historial de un punto de venta: todo lo que se le ha despachado.
export default function PuntoVentaFicha() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState(null)
  const { mostrarExito, avisoExito } = useExito()

  const { datos, error: errorCarga, refrescar } = useDatos(
    async () => {
      const [punto, despachos] = await Promise.all([
        pb.collection('puntos_venta').getOne(id),
        pb.collection('despachos').getFullList({
          filter: `punto_venta = ${comillas(id)}`,
          sort: '-fecha',
          expand: 'lote,lote.producto,lote.productor',
        }),
      ])
      return { punto, despachos }
    },
    ['puntos_venta', 'despachos'],
    [id],
  )

  if (errorCarga) return <ErrorCarga error={errorCarga} onReintentar={refrescar} />
  if (!datos) return <Cargando />
  const { punto, despachos } = datos

  const porProducto = {}
  for (const d of despachos) {
    const n = d.expand?.lote?.expand?.producto?.nombre || '—'
    porProducto[n] = (porProducto[n] || 0) + d.cantidad_kg
  }

  async function guardar(evento) {
    evento.preventDefault()
    const f = new FormData(evento.currentTarget)
    setError(null)
    try {
      await pb.collection('puntos_venta').update(id, { nombre: f.get('nombre').trim(), direccion: f.get('direccion').trim() })
      setEditando(false)
      mostrarExito('Cambios guardados.')
    } catch (e) {
      setError(e)
    }
  }

  async function borrar() {
    if (!window.confirm(`¿Borrar ${punto.nombre}?`)) return
    try {
      await pb.collection('puntos_venta').delete(id)
      navigate('/puntos-venta')
    } catch (e) {
      setError(e)
    }
  }

  return (
    <>
      <div className="ficha-cabecera">
        <Link to="/puntos-venta" className="volver">Puntos de venta</Link>
        <h1>{punto.nombre}</h1>
        <p className="ficha-subtitulo">{punto.direccion}</p>
      </div>

      {editando ? (
        <form className="formulario hoja-formulario" onSubmit={guardar}>
          <div className="formulario__par">
            <Campo etiqueta="Nombre" id="e-nombre"><input id="e-nombre" name="nombre" defaultValue={punto.nombre} required minLength="3" /></Campo>
            <Campo etiqueta="Dirección" id="e-dir"><input id="e-dir" name="direccion" defaultValue={punto.direccion} /></Campo>
          </div>
          <MensajeError error={error} />
          <div className="formulario__acciones">
            <button className="boton">Guardar cambios</button>
            <button type="button" className="boton boton--linea" onClick={() => setEditando(false)}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="formulario__acciones">
          <button className="boton boton--linea" onClick={() => setEditando(true)}>Editar datos</button>
          {despachos.length === 0 && <button className="boton boton--peligro" onClick={borrar}>Borrar punto de venta</button>}
          <MensajeError error={error} />
          {avisoExito}
        </div>
      )}

      <section aria-labelledby="t-totales">
        <h2 id="t-totales">Recibido en total</h2>
        {Object.keys(porProducto).length === 0 ? (
          <Vacio>Todavía no se le ha despachado nada.</Vacio>
        ) : (
          <ul className="lista-libro">
            {Object.entries(porProducto).map(([n, total]) => (
              <li key={n}><span>{n}</span><span className="num">{kg(total)}</span></li>
            ))}
          </ul>
        )}
      </section>

      {despachos.length > 0 && (
        <section aria-labelledby="t-desp">
          <h2 id="t-desp">Despachos</h2>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Lote</th>
                  <th scope="col">Producto</th>
                  <th scope="col">Productor</th>
                  <th scope="col" className="num">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {despachos.map((d) => (
                  <tr key={d.id}>
                    <td>{fechaHora(d.fecha)}</td>
                    <td className="codigo"><Link to={`/lotes/${d.lote}`}>{d.expand?.lote?.codigo}</Link></td>
                    <td>{d.expand?.lote?.expand?.producto?.nombre}</td>
                    <td>{d.expand?.lote?.expand?.productor?.nombre}</td>
                    <td className="num">{kg(d.cantidad_kg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
