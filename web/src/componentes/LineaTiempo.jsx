import { fechaHora } from '../lib/formato'

// Historial como anotaciones fechadas en el margen de la libreta.
// `entradas`: [{ id, fecha, titulo, detalle, tipo }] ya ordenadas.
export default function LineaTiempo({ entradas }) {
  if (!entradas.length) return <p className="vacio">Todavía no hay anotaciones.</p>
  return (
    <ol className="linea-tiempo">
      {entradas.map((e) => (
        <li key={e.id} className={`linea-tiempo__item linea-tiempo__item--${e.tipo || 'etapa'}`}>
          <time dateTime={e.fecha}>{fechaHora(e.fecha)}</time>
          <div>
            <p className="linea-tiempo__titulo">{e.titulo}</p>
            {e.detalle && <p className="linea-tiempo__detalle">{e.detalle}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}
