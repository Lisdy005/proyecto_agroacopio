import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { comillas, dinero } from '../lib/formato'
import { Campo, Cargando, Encabezado, ErrorCarga, MensajeError, Vacio } from '../componentes/comunes'

export default function Productores() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [error, setError] = useState(null)
  const [nuevo, setNuevo] = useState(null)
  const [abierto, setAbierto] = useState(false)

  const filtro = q.trim() ? `(nombre ~ ${comillas(q.trim())} || codigo ~ ${comillas(q.trim())} || telefono ~ ${comillas(q.trim())})` : ''
  const { datos, error: errorCarga, refrescar, recientes } = useDatos(
    () => pb.collection('v_cuentas').getFullList({ sort: 'codigo', filter: filtro }),
    ['productores', 'lotes', 'pagos', 'despachos'],
    [filtro],
  )

  async function registrar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    setError(null)
    try {
      const p = await pb.collection('productores').create({
        nombre: form.get('nombre').trim(),
        telefono: form.get('telefono').trim(),
        localidad: form.get('localidad').trim(),
      })
      setNuevo(p)
      evento.target.reset()
    } catch (e) {
      setError(e)
    }
  }

  return (
    <>
      <Encabezado titulo="Productores">
        <button className="boton" aria-expanded={abierto} onClick={() => { setAbierto((v) => !v); setNuevo(null) }}>
          {abierto ? 'Cerrar formulario' : 'Registrar productor'}
        </button>
      </Encabezado>

      {abierto && (
        <form className="formulario hoja-formulario" onSubmit={registrar}>
          <h2>Nuevo productor</h2>
          <p className="nota">El código de productor lo asigna el sistema al guardar.</p>
          <div className="formulario__par">
            <Campo etiqueta="Nombre y apellidos" id="nombre">
              <input id="nombre" name="nombre" required minLength="3" maxLength="100" autoComplete="off" />
            </Campo>
            <Campo etiqueta="Teléfono" id="telefono" ayuda="8 dígitos, sin espacios.">
              <input id="telefono" name="telefono" required pattern="[0-9]{8}" inputMode="numeric" maxLength="8" />
            </Campo>
          </div>
          <Campo etiqueta="Localidad" id="localidad">
            <input id="localidad" name="localidad" maxLength="100" />
          </Campo>
          <MensajeError error={error} />
          {nuevo && (
            <p className="exito" role="status">
              {nuevo.nombre} quedó registrado con el código <strong className="codigo">{nuevo.codigo}</strong>.{' '}
              <Link to={`/productores/${nuevo.id}`}>Abrir su ficha</Link>
            </p>
          )}
          <button className="boton">Guardar productor</button>
        </form>
      )}

      <div className="filtros">
        <div className="campo campo--ancho">
          <label htmlFor="buscar">Buscar por nombre, código o teléfono</label>
          <input id="buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {errorCarga && <ErrorCarga error={errorCarga} onReintentar={refrescar} />}
      {!datos && !errorCarga && <Cargando />}
      {datos && datos.length === 0 && <Vacio>No hay productores que coincidan.</Vacio>}
      {datos && datos.length > 0 && (
        <div className="tabla-envoltura">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nombre</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Localidad</th>
                <th scope="col" className="num">Lotes</th>
                <th scope="col" className="num">Se le debe</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((p) => (
                <tr key={p.id} className={`fila-enlace${recientes.has(p.id) ? ' fila--fresca' : ''}`} onClick={() => navigate(`/productores/${p.id}`)}>
                  <td className="codigo"><Link to={`/productores/${p.id}`}>{p.codigo}</Link></td>
                  <td>{p.nombre}</td>
                  <td className="num-texto">{p.telefono}</td>
                  <td>{p.localidad || <span className="tenue">—</span>}</td>
                  <td className="num">{p.total_lotes}</td>
                  <td className="num">{p.saldo > 0 ? dinero(p.saldo) : <span className="tenue">al día</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
