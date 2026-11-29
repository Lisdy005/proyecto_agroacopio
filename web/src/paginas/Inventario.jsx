import { Link } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { POR_VENCER_DIAS, diasHasta, fecha, kg, textoVencimiento } from '../lib/formato'
import { Cargando, Encabezado, ErrorCarga, Vacio } from '../componentes/comunes'

// Inventario: kilos por producto y, dentro de cada uno, sus lotes ordenados por
// el que vence primero (que es el que debe salir primero).
export default function Inventario() {
  const { datos, error, refrescar, recientes } = useDatos(
    async () => {
      const [productos, lotes] = await Promise.all([
        pb.collection('v_inventario').getFullList({ sort: 'nombre' }),
        pb.collection('v_lotes').getFullList({ filter: "estado = 'aceptado' && existencia > 0", sort: 'vencimiento' }),
      ])
      return { productos, lotes }
    },
    ['lotes', 'despachos', 'productos'],
  )

  if (error) return <ErrorCarga error={error} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  return (
    <>
      <Encabezado titulo="Inventario">
        <Link to="/despachos" className="boton">Registrar despacho</Link>
      </Encabezado>
      <p className="nota nota--intro">
        Primero vence, primero sale: en cada producto, el lote marcado como siguiente es el único que se puede despachar.
      </p>

      {datos.productos.map((p) => {
        const lotes = datos.lotes.filter((l) => l.producto === p.id)
        const siguiente = lotes.find((l) => !l.vencido)
        return (
          <section key={p.id} className="producto-inventario" aria-labelledby={`p-${p.id}`}>
            <header>
              <h2 id={`p-${p.id}`}>{p.nombre}</h2>
              <p className="producto-inventario__total">
                <span className="num">{kg(p.existencia_vigente)}</span> para despachar
                {p.existencia > p.existencia_vigente && (
                  <span className="marca marca--roja">{kg(p.existencia - p.existencia_vigente)} vencidos</span>
                )}
              </p>
            </header>
            {lotes.length === 0 ? (
              <Vacio>Sin existencias de {p.nombre.toLowerCase()}.</Vacio>
            ) : (
              <div className="tabla-envoltura">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th scope="col">Lote</th>
                      <th scope="col">Productor</th>
                      <th scope="col">Calidad</th>
                      <th scope="col" className="num">En almacén</th>
                      <th scope="col">Vence</th>
                      <th scope="col"><span className="solo-lectores">Estado</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lotes.map((l) => {
                      const pronto = !l.vencido && diasHasta(l.vencimiento) <= POR_VENCER_DIAS
                      return (
                        <tr
                          key={l.id}
                          className={`${l.vencido ? 'fila--vencida' : l === siguiente ? 'fila--siguiente' : ''}${recientes.has(l.id) ? ' fila--fresca' : ''}`}
                        >
                          <td className="codigo"><Link to={`/lotes/${l.id}`}>{l.codigo}</Link></td>
                          <td>{l.productor_nombre}</td>
                          <td>{l.calidad}</td>
                          <td className="num">{kg(l.existencia)}</td>
                          <td>
                            {fecha(l.vencimiento)}{' '}
                            <span className={l.vencido ? 'marca marca--roja' : pronto ? 'marca marca--ambar' : 'tenue'}>
                              {textoVencimiento(l.vencimiento)}
                            </span>
                          </td>
                          <td>
                            {l === siguiente && (
                              <Link to={`/despachos?producto=${p.id}&lote=${l.id}`} className="siguiente">Sale primero</Link>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}
    </>
  )
}
