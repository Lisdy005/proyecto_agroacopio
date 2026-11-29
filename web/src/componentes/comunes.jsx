import { mensajeError } from '../lib/pb'

// Piezas pequeñas que se repiten en todas las páginas.

export function Encabezado({ titulo, children, volver }) {
  return (
    <div className="encabezado">
      {volver}
      <h1>{titulo}</h1>
      {children && <div className="encabezado__acciones">{children}</div>}
    </div>
  )
}

export function Cargando() {
  return <p className="nota">Buscando en la libreta…</p>
}

export function ErrorCarga({ error, onReintentar }) {
  return (
    <div className="aviso" role="alert">
      <p>{mensajeError(error)}</p>
      {onReintentar && (
        <button className="boton boton--linea" onClick={onReintentar}>
          Intentar de nuevo
        </button>
      )}
    </div>
  )
}

export function MensajeError({ error }) {
  if (!error) return null
  return (
    <p className="error" role="alert">
      {typeof error === 'string' ? error : mensajeError(error)}
    </p>
  )
}

export function Campo({ etiqueta, ayuda, children, id }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  )
}

export function Dato({ nombre, children, destacado = false }) {
  return (
    <div className={`dato${destacado ? ' dato--destacado' : ''}`}>
      <dt>{nombre}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function Vacio({ children }) {
  return <p className="vacio">{children}</p>
}
