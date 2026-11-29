import { useState } from 'react'
import { Link } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { kg } from '../lib/formato'
import { Campo, Cargando, Encabezado, ErrorCarga, MensajeError, Vacio } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

export default function PuntosVenta() {
  const [error, setError] = useState(null)
  const { mostrarExito, avisoExito } = useExito()
  const { datos, error: errorCarga, refrescar } = useDatos(
    async () => {
      const [puntos, despachos] = await Promise.all([
        pb.collection('puntos_venta').getFullList({ sort: 'nombre' }),
        pb.collection('despachos').getFullList({ fields: 'punto_venta,cantidad_kg' }),
      ])
      return { puntos, despachos }
    },
    ['puntos_venta', 'despachos'],
  )

  async function crear(evento) {
    evento.preventDefault()
    const f = new FormData(evento.currentTarget)
    setError(null)
    try {
      await pb.collection('puntos_venta').create({ nombre: f.get('nombre').trim(), direccion: f.get('direccion').trim() })
      evento.target.reset()
      mostrarExito('Punto de venta añadido.')
    } catch (e) {
      setError(e)
    }
  }

  if (errorCarga) return <ErrorCarga error={errorCarga} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  const total = (id) => datos.despachos.filter((d) => d.punto_venta === id).reduce((s, d) => s + d.cantidad_kg, 0)

  return (
    <>
      <Encabezado titulo="Puntos de venta" />
      {datos.puntos.length === 0 ? (
        <Vacio>Añade el primer punto de venta para poder despachar.</Vacio>
      ) : (
        <ul className="lista-libro lista-libro--grande">
          {datos.puntos.map((p) => (
            <li key={p.id}>
              <Link to={`/puntos-venta/${p.id}`}>{p.nombre}</Link>
              <span className="tenue">{p.direccion}</span>
              <span className="num">{kg(total(p.id))} recibidos</span>
            </li>
          ))}
        </ul>
      )}

      <form className="formulario hoja-formulario" onSubmit={crear}>
        <h2>Añadir punto de venta</h2>
        <div className="formulario__par">
          <Campo etiqueta="Nombre" id="pv-nombre">
            <input id="pv-nombre" name="nombre" required minLength="3" maxLength="100" />
          </Campo>
          <Campo etiqueta="Dirección" id="pv-dir">
            <input id="pv-dir" name="direccion" maxLength="200" />
          </Campo>
        </div>
        <MensajeError error={error} />
        {avisoExito}
        <button className="boton">Añadir punto de venta</button>
      </form>
    </>
  )
}
