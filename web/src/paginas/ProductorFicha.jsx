import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { comillas, dinero, fecha, fechaCalendario, fechaHora, kg, nombreEtapa } from '../lib/formato'
import Sello from '../componentes/Sello'
import LineaTiempo from '../componentes/LineaTiempo'
import { Campo, Cargando, Dato, ErrorCarga, MensajeError, Vacio } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

// Ficha del productor: su cuenta, pagos, lotes e historial completo.
export default function ProductorFicha() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [editando, setEditando] = useState(false)
  const [error, setError] = useState(null)
  const [errorPago, setErrorPago] = useState(null)
  const { mostrarExito, avisoExito } = useExito()

  const { datos, error: errorCarga, refrescar } = useDatos(
    async () => {
      const f = `productor = ${comillas(id)}`
      const [productor, cuenta, lotes, pagos, eventos] = await Promise.all([
        pb.collection('productores').getOne(id),
        pb.collection('v_cuentas').getOne(id),
        pb.collection('v_lotes').getFullList({ filter: f, sort: '-codigo' }),
        pb.collection('pagos').getFullList({ filter: f, sort: '-fecha' }),
        pb.collection('eventos').getFullList({ filter: `lote.productor = ${comillas(id)}`, sort: 'fecha', expand: 'lote' }),
      ])
      return { productor, cuenta, lotes, pagos, eventos }
    },
    ['productores', 'lotes', 'pagos', 'eventos', 'despachos'],
    [id],
  )

  if (errorCarga) return <ErrorCarga error={errorCarga} onReintentar={refrescar} />
  if (!datos) return <Cargando />
  const { productor, cuenta, lotes, pagos, eventos } = datos

  async function guardar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    setError(null)
    try {
      await pb.collection('productores').update(id, {
        nombre: form.get('nombre').trim(),
        telefono: form.get('telefono').trim(),
        localidad: form.get('localidad').trim(),
      })
      setEditando(false)
      mostrarExito('Cambios guardados.')
    } catch (e) {
      setError(e)
    }
  }

  async function borrar() {
    if (!window.confirm(`¿Borrar a ${productor.nombre}?`)) return
    try {
      await pb.collection('productores').delete(id)
      navigate('/productores')
    } catch (e) {
      setError(e)
    }
  }

  async function pagar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    const monto = Number(form.get('monto'))
    if (!window.confirm(`¿Registrar un pago de ${dinero(monto)} a ${productor.nombre}? Los pagos no se pueden editar ni borrar.`)) return
    setErrorPago(null)
    try {
      await pb.collection('pagos').create({ productor: id, monto, nota: form.get('nota').trim() })
      mostrarExito(`Pago registrado: ${dinero(monto)}.`)
      evento.target.reset()
    } catch (e) {
      setErrorPago(e)
    }
  }

  const historial = [
    ...eventos.map((e) => ({
      id: e.id,
      fecha: e.fecha,
      tipo: e.a,
      titulo: `${e.expand?.lote?.codigo}: ${e.de ? `${nombreEtapa(e.de)} → ` : ''}${nombreEtapa(e.a)}`,
      detalle: e.detalle,
    })),
    ...pagos.map((p) => ({
      id: p.id, fecha: p.fecha, tipo: 'pago', titulo: `Pago de ${dinero(p.monto)}`, detalle: p.nota,
    })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha))

  return (
    <>
      <div className="ficha-cabecera">
        <Link to="/productores" className="volver">Productores</Link>
        <div className="ficha-cabecera__fila">
          <div>
            <h1 className="ficha-codigo">{productor.codigo}</h1>
            <p className="ficha-subtitulo">{productor.nombre}</p>
          </div>
          <Link to={`/lotes/nuevo?productor=${id}`} className="boton boton--linea">Registrar lote suyo</Link>
        </div>
      </div>

      <div className="ficha">
        <section className="ficha__datos" aria-labelledby="t-cuenta">
          <h2 id="t-cuenta">Cuenta</h2>
          {avisoExito}
          <dl className="cuenta">
            <Dato nombre="Acreditado por lotes aceptados" cifra>{dinero(cuenta.acreditado)}</Dato>
            <Dato nombre="Ya pagado" cifra>− {dinero(cuenta.pagado)}</Dato>
            <Dato nombre="Se le debe" destacado cifra>{dinero(cuenta.saldo)}</Dato>
          </dl>

          {cuenta.saldo > 0 ? (
            <form className="formulario" onSubmit={pagar}>
              <h3>Registrar pago</h3>
              <div className="formulario__par">
                <Campo etiqueta="Monto (CUP)" id="monto" ayuda={`Como máximo ${dinero(cuenta.saldo)}.`}>
                  <input id="monto" name="monto" type="number" min="0.01" max={cuenta.saldo} step="0.01" required inputMode="decimal" />
                </Campo>
                <Campo etiqueta="Nota (opcional)" id="nota">
                  <input id="nota" name="nota" maxLength="200" placeholder="Efectivo, transferencia…" />
                </Campo>
              </div>
              <MensajeError error={errorPago} />
              <button className="boton">Registrar pago</button>
            </form>
          ) : (
            <p className="nota">No se le debe nada.</p>
          )}

          <h3>Datos del productor</h3>
          {editando ? (
            <form className="formulario" onSubmit={guardar}>
              <Campo etiqueta="Nombre y apellidos" id="e-nombre">
                <input id="e-nombre" name="nombre" defaultValue={productor.nombre} required minLength="3" />
              </Campo>
              <Campo etiqueta="Teléfono" id="e-tel" ayuda="8 dígitos.">
                <input id="e-tel" name="telefono" defaultValue={productor.telefono} required pattern="[0-9]{8}" inputMode="numeric" />
              </Campo>
              <Campo etiqueta="Localidad" id="e-loc">
                <input id="e-loc" name="localidad" defaultValue={productor.localidad} />
              </Campo>
              <MensajeError error={error} />
              <div className="formulario__acciones">
                <button className="boton">Guardar cambios</button>
                <button type="button" className="boton boton--linea" onClick={() => setEditando(false)}>Cancelar</button>
              </div>
            </form>
          ) : (
            <>
              <dl className="datos">
                <Dato nombre="Teléfono" cifra>{productor.telefono}</Dato>
                <Dato nombre="Localidad">{productor.localidad || '—'}</Dato>
                <Dato nombre="Registrado">{fecha(productor.created)}</Dato>
              </dl>
              <MensajeError error={error} />
              <div className="formulario__acciones">
                <button className="boton boton--linea" onClick={() => setEditando(true)}>Editar datos</button>
                {lotes.length === 0 && pagos.length === 0 && (
                  <button className="boton boton--peligro" onClick={borrar}>Borrar productor</button>
                )}
              </div>
            </>
          )}
        </section>

        <section className="ficha__accion" aria-labelledby="t-lotes">
          <h2 id="t-lotes">Sus lotes</h2>
          {lotes.length === 0 ? (
            <Vacio>Todavía no ha entregado nada.</Vacio>
          ) : (
            <ul className="lista-libro lista-libro--lotes">
              {lotes.map((l) => (
                <li key={l.id}>
                  <Link to={`/lotes/${l.id}`} className="codigo">{l.codigo}</Link>
                  <span>
                    {l.fecha_recepcion
                      ? `${kg(l.peso_neto)} de ${l.producto_nombre.toLowerCase()}`
                      : `Unos ${kg(l.cantidad_estimada_kg)} de ${l.producto_nombre.toLowerCase()}, llega ${fechaCalendario(l.fecha_prevista)}`}
                    {l.estado === 'aceptado' && `, valen ${dinero(l.valor)}`}
                  </span>
                  <Sello estado={l.estado} />
                </li>
              ))}
            </ul>
          )}

          <h2>Pagos recibidos</h2>
          {pagos.length === 0 ? (
            <Vacio>Sin pagos registrados.</Vacio>
          ) : (
            <ul className="lista-libro">
              {pagos.map((p) => (
                <li key={p.id}>
                  <span>{fechaHora(p.fecha)}</span>
                  <span className="tenue">{p.nota}</span>
                  <span className="num">{dinero(p.monto)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ficha__historial" aria-labelledby="t-hist">
          <h2 id="t-hist">Historial</h2>
          <LineaTiempo entradas={historial} />
        </section>
      </div>
    </>
  )
}
