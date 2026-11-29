import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { ETAPAS, comillas, fecha, fechaCalendario, kg } from '../lib/formato'
import Sello from '../componentes/Sello'
import { Cargando, Encabezado, ErrorCarga, Vacio } from '../componentes/comunes'

// Libro de lotes con filtros. Los filtros viven en la URL (?etapa=aceptado),
// así se pueden compartir enlaces y el Resumen puede enlazar a un filtro.
export default function Lotes() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const etapa = params.get('etapa') || ''
  const producto = params.get('producto') || ''
  const productor = params.get('productor') || ''
  const q = params.get('q') || ''

  const cambiar = (clave, valor) => {
    const nuevos = new URLSearchParams(params)
    if (valor) nuevos.set(clave, valor)
    else nuevos.delete(clave)
    setParams(nuevos, { replace: true })
  }

  const filtro = useMemo(() => {
    const partes = []
    if (etapa) partes.push(`estado = ${comillas(etapa)}`)
    if (producto) partes.push(`producto = ${comillas(producto)}`)
    if (productor) partes.push(`productor = ${comillas(productor)}`)
    if (q.trim()) {
      const t = comillas(q.trim())
      partes.push(`(codigo ~ ${t} || productor_nombre ~ ${t} || productor_codigo ~ ${t} || producto_nombre ~ ${t})`)
    }
    return partes.join(' && ')
  }, [etapa, producto, productor, q])

  const { datos: lotes, error, refrescar, recientes } = useDatos(
    () => pb.collection('v_lotes').getFullList({ filter: filtro, sort: '-codigo' }),
    ['lotes', 'despachos'],
    [filtro],
  )
  const { datos: catalogo } = useDatos(
    async () => ({
      productos: await pb.collection('productos').getFullList({ sort: 'nombre' }),
      productores: await pb.collection('productores').getFullList({ sort: 'nombre' }),
    }),
    ['productos', 'productores'],
  )

  const hayFiltros = etapa || producto || productor || q

  return (
    <>
      <Encabezado titulo="Lotes">
        <Link to="/lotes/nuevo" className="boton">Registrar lote</Link>
      </Encabezado>

      <form className="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="campo campo--ancho">
          <label htmlFor="q">Buscar por código o nombre</label>
          <input id="q" type="search" value={q} placeholder="L-0004, Juan, tomate…" onChange={(e) => cambiar('q', e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="f-etapa">Etapa</label>
          <select id="f-etapa" value={etapa} onChange={(e) => cambiar('etapa', e.target.value)}>
            <option value="">Todas</option>
            {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-producto">Producto</label>
          <select id="f-producto" value={producto} onChange={(e) => cambiar('producto', e.target.value)}>
            <option value="">Todos</option>
            {catalogo?.productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-productor">Productor</label>
          <select id="f-productor" value={productor} onChange={(e) => cambiar('productor', e.target.value)}>
            <option value="">Todos</option>
            {catalogo?.productores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </div>
        {hayFiltros && (
          <button type="button" className="boton boton--linea" onClick={() => setParams({}, { replace: true })}>
            Quitar filtros
          </button>
        )}
      </form>

      {error && <ErrorCarga error={error} onReintentar={refrescar} />}
      {!lotes && !error && <Cargando />}
      {lotes && lotes.length === 0 && (
        <Vacio>{hayFiltros ? 'Ningún lote coincide con estos filtros.' : 'Todavía no hay lotes. Registra el primero.'}</Vacio>
      )}
      {lotes && lotes.length > 0 && (
        <div className="tabla-envoltura">
          <table className="tabla tabla--fichas">
            <caption className="solo-lectores">Lotes registrados</caption>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Producto</th>
                <th scope="col">Productor</th>
                <th scope="col">Etapa</th>
                <th scope="col" className="num">Peso</th>
                <th scope="col">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {lotes.map((l) => (
                <tr key={l.id} className={`fila-enlace${recientes.has(l.id) ? ' fila--fresca' : ''}`} onClick={() => navigate(`/lotes/${l.id}`)}>
                  <td className="codigo"><Link to={`/lotes/${l.id}`}>{l.codigo}</Link></td>
                  <td>{l.producto_nombre}</td>
                  <td>{l.productor_nombre}</td>
                  <td><Sello estado={l.estado} /></td>
                  <td className="num">
                    {l.fecha_recepcion ? kg(l.peso_neto) : <span className="tenue">≈ {kg(l.cantidad_estimada_kg)}</span>}
                  </td>
                  <td>{l.fecha_recepcion ? fecha(l.fecha_recepcion) : <span className="tenue">{l.estado === 'cancelado' ? 'no llegó' : `prevista ${fechaCalendario(l.fecha_prevista)}`}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="nota">{lotes.length} {lotes.length === 1 ? 'lote' : 'lotes'}</p>
        </div>
      )}
    </>
  )
}
