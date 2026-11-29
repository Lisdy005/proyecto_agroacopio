import { useState } from 'react'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { FACTOR, dinero, kg } from '../lib/formato'
import { Campo, Cargando, Encabezado, ErrorCarga, MensajeError } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

// Catálogo: precio vigente por kilo y vida útil de cada producto.
// Cambiar un precio no afecta a los lotes ya aceptados (el servidor copió su precio).
export default function Productos() {
  const [editando, setEditando] = useState(null)
  const [error, setError] = useState(null)
  const [errorNuevo, setErrorNuevo] = useState(null)
  const { mostrarExito, avisoExito } = useExito()

  const { datos, error: errorCarga, refrescar } = useDatos(
    () => pb.collection('v_inventario').getFullList({ sort: 'nombre' }),
    ['productos', 'lotes', 'despachos'],
  )

  async function guardar(evento, id) {
    evento.preventDefault()
    const f = new FormData(evento.currentTarget)
    setError(null)
    try {
      await pb.collection('productos').update(id, {
        nombre: f.get('nombre').trim(),
        precio_kg: Number(f.get('precio')),
        vida_util_dias: Number(f.get('vida')),
      })
      setEditando(null)
      mostrarExito('Producto guardado.')
    } catch (e) {
      setError(e)
    }
  }

  async function crear(evento) {
    evento.preventDefault()
    const f = new FormData(evento.currentTarget)
    setErrorNuevo(null)
    try {
      await pb.collection('productos').create({
        nombre: f.get('nombre').trim(),
        precio_kg: Number(f.get('precio')),
        vida_util_dias: Number(f.get('vida')),
      })
      evento.target.reset()
      mostrarExito('Producto añadido al catálogo.')
    } catch (e) {
      setErrorNuevo(e)
    }
  }

  async function borrar(p) {
    if (!window.confirm(`¿Borrar ${p.nombre} del catálogo?`)) return
    setError(null)
    try {
      await pb.collection('productos').delete(p.id)
      mostrarExito(`${p.nombre} borrado del catálogo.`)
    } catch (e) {
      setError(e)
    }
  }

  if (errorCarga) return <ErrorCarga error={errorCarga} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  return (
    <>
      <Encabezado titulo="Productos y precios" />
      <p className="nota nota--intro">
        La calidad paga un porcentaje del precio: A el {FACTOR.A * 100} %, B el {Math.round(FACTOR.B * 100)} % y C el{' '}
        {Math.round(FACTOR.C * 100)} %. Un cambio de precio solo afecta a los lotes que se acepten después.
      </p>

      <MensajeError error={error} />
      {avisoExito}
      <div className="tabla-envoltura">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col" className="num">Precio por kg</th>
              <th scope="col" className="num">Vida útil</th>
              <th scope="col" className="num">En almacén</th>
              <th scope="col"><span className="solo-lectores">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {datos.map((p) =>
              editando === p.id ? (
                <tr key={p.id} className="fila-edicion">
                  <td colSpan="5">
                    <form className="edicion-linea" onSubmit={(e) => guardar(e, p.id)}>
                      <Campo etiqueta="Nombre" id={`n-${p.id}`}>
                        <input id={`n-${p.id}`} name="nombre" defaultValue={p.nombre} required minLength="2" />
                      </Campo>
                      <Campo etiqueta="Precio por kg (CUP)" id={`p-${p.id}`}>
                        <input id={`p-${p.id}`} name="precio" type="number" min="0.01" step="0.01" defaultValue={p.precio_kg} required />
                      </Campo>
                      <Campo etiqueta="Vida útil (días)" id={`v-${p.id}`}>
                        <input id={`v-${p.id}`} name="vida" type="number" min="1" step="1" defaultValue={p.vida_util_dias} required />
                      </Campo>
                      <button className="boton">Guardar</button>
                      <button type="button" className="boton boton--linea" onClick={() => setEditando(null)}>Cancelar</button>
                    </form>
                  </td>
                </tr>
              ) : (
                <tr key={p.id}>
                  <td>{p.nombre}</td>
                  <td className="num">{dinero(p.precio_kg)}</td>
                  <td className="num">{p.vida_util_dias} días</td>
                  <td className="num">{kg(p.existencia)}</td>
                  <td className="acciones">
                    <button className="boton boton--chico boton--linea" onClick={() => { setEditando(p.id); setError(null) }}>Editar</button>
                    <button className="boton boton--chico boton--texto" onClick={() => borrar(p)}>Borrar</button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>

      <form className="formulario hoja-formulario" onSubmit={crear}>
        <h2>Añadir producto</h2>
        <div className="formulario__trio">
          <Campo etiqueta="Nombre" id="nuevo-nombre">
            <input id="nuevo-nombre" name="nombre" required minLength="2" maxLength="60" />
          </Campo>
          <Campo etiqueta="Precio por kg (CUP)" id="nuevo-precio">
            <input id="nuevo-precio" name="precio" type="number" min="0.01" step="0.01" required />
          </Campo>
          <Campo etiqueta="Vida útil (días)" id="nuevo-vida">
            <input id="nuevo-vida" name="vida" type="number" min="1" step="1" required />
          </Campo>
        </div>
        <MensajeError error={errorNuevo} />
        <button className="boton">Añadir al catálogo</button>
      </form>
    </>
  )
}
