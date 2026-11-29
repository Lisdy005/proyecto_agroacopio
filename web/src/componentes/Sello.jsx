import { nombreEtapa } from '../lib/formato'

// Sello de goma con la etapa del lote. Al cambiar de etapa, `key` hace que
// React cree un sello nuevo y se reproduzca la animación de estampado.
export default function Sello({ estado, grande = false }) {
  return (
    <span
      key={estado}
      className={`sello sello--${estado}${grande ? ' sello--grande' : ''}`}
      role="status"
      aria-label={`Etapa: ${nombreEtapa(estado)}`}
    >
      {nombreEtapa(estado)}
    </span>
  )
}
