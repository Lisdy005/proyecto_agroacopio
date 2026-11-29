import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { pb, urlFoto } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import {
  FACTOR, cifra, comillas, dinero, fecha, fechaCalendario, fechaHora, kg, nombreEtapa, textoVencimiento, diasHasta, POR_VENCER_DIAS,
} from '../lib/formato'
import Sello from '../componentes/Sello'
import LineaTiempo from '../componentes/LineaTiempo'
import { Campo, Cargando, Dato, ErrorCarga, MensajeError } from '../componentes/comunes'
import { useExito } from '../hooks/useExito'

// Ficha de un lote: sus datos, la acción de su etapa actual y su historial.
export default function LoteFicha() {
  const { id } = useParams()
  const location = useLocation()
  const { mostrarExito, avisoExito } = useExito()

  // Si venimos de "Registrar lote", se confirma con el código que dio el servidor.
  useEffect(() => {
    if (location.state?.creado) mostrarExito(`Lote ${location.state.creado} registrado.`)
  }, [location.state, mostrarExito])

  const { datos, error, refrescar } = useDatos(
    async () => {
      const [lote, calculo, eventos, despachos] = await Promise.all([
        pb.collection('lotes').getOne(id, { expand: 'productor,producto' }),
        pb.collection('v_lotes').getOne(id),
        pb.collection('eventos').getFullList({ filter: `lote = ${comillas(id)}`, sort: 'fecha' }),
        pb.collection('despachos').getFullList({ filter: `lote = ${comillas(id)}`, sort: 'fecha', expand: 'punto_venta' }),
      ])
      return { lote, calculo, eventos, despachos }
    },
    ['lotes', 'eventos', 'despachos', 'productos'],
    [id],
  )

  if (error) return <ErrorCarga error={error} onReintentar={refrescar} />
  if (!datos) return <Cargando />

  const { lote, calculo: c, eventos, despachos } = datos
  const productor = lote.expand.productor
  const producto = lote.expand.producto
  const recibido = Boolean(lote.fecha_recepcion)

  const historial = [
    ...eventos.map((e) => ({
      id: e.id,
      fecha: e.fecha,
      tipo: e.a,
      titulo: e.de ? `${nombreEtapa(e.de)} → ${nombreEtapa(e.a)}` : nombreEtapa(e.a),
      detalle: e.detalle,
    })),
    ...despachos.map((d) => ({
      id: d.id,
      fecha: d.fecha,
      tipo: 'despacho',
      titulo: `Despacho de ${kg(d.cantidad_kg)}`,
      detalle: `A ${d.expand?.punto_venta?.nombre}`,
    })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha))

  const porVencer = lote.estado === 'aceptado' && c.existencia > 0 && diasHasta(c.vencimiento) <= POR_VENCER_DIAS

  return (
    <>
      <div className="ficha-cabecera">
        <Link to="/lotes" className="volver">Lotes</Link>
        <div className="ficha-cabecera__fila">
          <div>
            <h1 className="ficha-codigo">{lote.codigo}</h1>
            <p className="ficha-subtitulo">
              {producto.nombre} de <Link to={`/productores/${productor.id}`}>{productor.nombre}</Link>{' '}
              <span className="tenue">({productor.codigo})</span>
            </p>
          </div>
          <Sello estado={lote.estado} grande />
        </div>
      </div>

      <div className="ficha">
        <section className="ficha__datos" aria-labelledby="t-datos">
          <h2 id="t-datos">Anotado</h2>
          <dl className="datos">
            <Dato nombre="Cantidad estimada" cifra>{kg(lote.cantidad_estimada_kg)}</Dato>
            <Dato nombre="Llegada prevista">{fechaCalendario(lote.fecha_prevista)}</Dato>
            {recibido && (
              <>
                <Dato nombre="Recibido">{fechaHora(lote.fecha_recepcion)}</Dato>
                <Dato nombre="Peso bruto" cifra>{kg(lote.peso_bruto_kg)}</Dato>
                <Dato nombre="Recipiente" cifra>− {kg(lote.peso_recipiente_kg)}</Dato>
                <Dato nombre="Peso neto" destacado cifra>{kg(c.peso_neto)}</Dato>
              </>
            )}
            {lote.estado === 'aceptado' && (
              <>
                <Dato nombre="Calidad">{lote.calidad}, paga el {Math.round(FACTOR[lote.calidad] * 100)} %</Dato>
                <Dato nombre="Precio por kilo" cifra>{dinero(lote.precio_kg)}</Dato>
                <Dato nombre="Valor del lote" destacado cifra>{dinero(c.valor)}</Dato>
                <Dato nombre="Despachado" cifra>{kg(c.despachado)}</Dato>
                <Dato nombre="En almacén" destacado cifra>{kg(c.existencia)}</Dato>
                <Dato nombre="Vencimiento">
                  {fecha(c.vencimiento)}{' '}
                  <span className={c.vencido ? 'marca marca--roja' : porVencer ? 'marca marca--ambar' : 'tenue'}>
                    {textoVencimiento(c.vencimiento)}
                  </span>
                </Dato>
              </>
            )}
            {lote.estado === 'rechazado' && <Dato nombre="Motivo del rechazo" destacado>{lote.motivo_rechazo}</Dato>}
          </dl>

          {lote.fotos.length > 0 && (
            <ul className="fotos">
              {lote.fotos.map((f, i) => (
                <li key={f}>
                  <a href={urlFoto(lote, f)} target="_blank" rel="noreferrer">
                    <img src={urlFoto(lote, f, '300x300')} alt={`Foto ${i + 1} del lote ${lote.codigo}`} loading="lazy" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ficha__accion" aria-labelledby="t-accion">
          <h2 id="t-accion">Siguiente paso</h2>
          {avisoExito}
          <Accion lote={lote} producto={producto} calculo={c} mostrarExito={mostrarExito} />
        </section>

        <section className="ficha__historial" aria-labelledby="t-hist">
          <h2 id="t-hist">Historial</h2>
          <LineaTiempo entradas={historial} />
        </section>
      </div>
    </>
  )
}

// Formulario según la etapa actual. Cada botón pide al servidor UN cambio de
// etapa; si el servidor lo rechaza, se muestra su motivo.
function Accion({ lote, producto, calculo, mostrarExito }) {
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [bruto, setBruto] = useState('')
  const [recipiente, setRecipiente] = useState('')
  const [calidad, setCalidad] = useState('')
  const [decision, setDecision] = useState('aceptar')

  // `exito`: el aviso que se muestra si el servidor acepta el cambio.
  async function cambiar(datos, confirmar, exito) {
    if (confirmar && !window.confirm(confirmar)) return
    setEnviando(true)
    setError(null)
    try {
      await pb.collection('lotes').update(lote.id, datos)
      mostrarExito(exito)
    } catch (e) {
      setError(e)
    } finally {
      setEnviando(false)
    }
  }

  if (lote.estado === 'anunciado') {
    const neto = Number(bruto) - Number(recipiente)
    return (
      <>
        <form
          className="formulario"
          onSubmit={(e) => {
            e.preventDefault()
            cambiar(
              { estado: 'recibido', peso_bruto_kg: Number(bruto), peso_recipiente_kg: Number(recipiente) },
              null,
              `Llegada registrada: ${kg(neto)} netos.`,
            )
          }}
        >
          <p className="nota">El lote llegó al centro: registra el pesaje.</p>
          <div className="formulario__par">
            <Campo etiqueta="Peso bruto (kg)" id="bruto">
              <input id="bruto" type="number" min="0.01" step="0.01" inputMode="decimal" required value={bruto} onChange={(e) => setBruto(e.target.value)} />
            </Campo>
            <Campo etiqueta="Peso del recipiente (kg)" id="recipiente" ayuda="Jabas, cajas o sacos.">
              <input id="recipiente" type="number" min="0" step="0.01" inputMode="decimal" required value={recipiente} onChange={(e) => setRecipiente(e.target.value)} />
            </Campo>
          </div>
          {bruto !== '' && recipiente !== '' && (
            <p className={`calculo${neto > 0 ? '' : ' calculo--mal'}`}>
              Peso neto: <strong>{kg(neto)}</strong>
            </p>
          )}
          <MensajeError error={error} />
          <button className="boton" disabled={enviando}>Registrar llegada</button>
        </form>
        <button
          className="boton boton--peligro"
          disabled={enviando}
          onClick={() => cambiar({ estado: 'cancelado' }, `¿Cancelar el anuncio del lote ${lote.codigo}? No se puede deshacer.`, 'Anuncio cancelado.')}
        >
          Cancelar anuncio
        </button>
      </>
    )
  }

  if (lote.estado === 'recibido') {
    return (
      <>
        <p className="nota">Pesado y en el centro. El siguiente paso es revisar su calidad.</p>
        <MensajeError error={error} />
        <button className="boton" disabled={enviando} onClick={() => cambiar({ estado: 'en_control' }, null, 'Lote pasado a control de calidad.')}>
          Pasar a control de calidad
        </button>
      </>
    )
  }

  if (lote.estado === 'en_control') {
    return (
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault()
          const motivo = new FormData(e.currentTarget).get('motivo')
          if (decision === 'aceptar') {
            cambiar({ estado: 'aceptado', calidad }, `¿Aceptar ${lote.codigo} con calidad ${calidad}? La calidad y el precio quedan fijos.`, `Lote aceptado con calidad ${calidad}.`)
          } else {
            cambiar({ estado: 'rechazado', motivo_rechazo: motivo }, `¿Rechazar ${lote.codigo}? Un lote rechazado no se paga.`, 'Lote rechazado.')
          }
        }}
      >
        <fieldset className="decision">
          <legend>Resultado del control</legend>
          <label><input type="radio" name="decision" checked={decision === 'aceptar'} onChange={() => setDecision('aceptar')} /> Pasa el control</label>
          <label><input type="radio" name="decision" checked={decision === 'rechazar'} onChange={() => setDecision('rechazar')} /> No pasa</label>
        </fieldset>

        {decision === 'aceptar' ? (
          <fieldset className="calidades">
            <legend>Calidad</legend>
            {['A', 'B', 'C'].map((q) => (
              <label key={q} className={`calidad${calidad === q ? ' calidad--elegida' : ''}`}>
                <input type="radio" name="calidad" value={q} required checked={calidad === q} onChange={() => setCalidad(q)} />
                <span className="calidad__letra">{q}</span>
                <span className="calidad__pago">paga {Math.round(FACTOR[q] * 100)} %</span>
                <span className="calidad__valor">{cifra(Math.round(calculo.peso_neto * producto.precio_kg * FACTOR[q]))} CUP</span>
              </label>
            ))}
            <p className="nota">Precio vigente de {producto.nombre.toLowerCase()}: {dinero(producto.precio_kg)} por kg, sobre {kg(calculo.peso_neto)} netos.</p>
          </fieldset>
        ) : (
          <Campo etiqueta="Motivo del rechazo" id="motivo">
            <textarea id="motivo" name="motivo" rows="3" required minLength="3" placeholder="Por ejemplo: daño de plagas en más del 30 % del lote" />
          </Campo>
        )}
        <MensajeError error={error} />
        <button className={`boton${decision === 'rechazar' ? ' boton--peligro' : ''}`} disabled={enviando}>
          {decision === 'aceptar' ? 'Aceptar lote' : 'Rechazar lote'}
        </button>
      </form>
    )
  }

  if (lote.estado === 'aceptado') {
    if (calculo.existencia <= 0) return <p className="nota">Despachado por completo. El lote está cerrado.</p>
    if (calculo.vencido) return <p className="nota">Este lote venció con {kg(calculo.existencia)} en almacén y ya no se puede despachar.</p>
    return (
      <>
        <p className="nota">Quedan {kg(calculo.existencia)} en almacén.</p>
        <Link to={`/despachos?producto=${lote.producto}&lote=${lote.id}`} className="boton">Despachar de este lote</Link>
      </>
    )
  }

  if (lote.estado === 'rechazado') return <p className="nota">Rechazado en control. No se paga y no cambia más.</p>
  return <p className="nota">Anuncio cancelado. El lote no cambia más.</p>
}
