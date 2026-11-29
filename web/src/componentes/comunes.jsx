import { useEffect } from 'react'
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

// `cifra`: pesos y montos van en letra de máquina, como en la libreta.
export function Dato({ nombre, children, destacado = false, cifra = false }) {
  return (
    <div className={`dato${destacado ? ' dato--destacado' : ''}${cifra ? ' dato--cifra' : ''}`}>
      <dt>{nombre}</dt>
      <dd>{children}</dd>
    </div>
  )
}

// Confirma lo que se acaba de hacer, con el mismo nombre que el botón
// ("Registrar llegada" → "Llegada registrada"), y se oculta solo.
export function Exito({ mensaje, alCerrar, duracion = 5000 }) {
  useEffect(() => {
    if (!mensaje) return
    const id = setTimeout(alCerrar, duracion)
    return () => clearTimeout(id) // limpieza: si cambia o se sale, no queda el temporizador
  }, [mensaje, alCerrar, duracion])
  if (!mensaje) return null
  return (
    <p className="exito" role="status">
      {mensaje}
    </p>
  )
}

export function Vacio({ children }) {
  return <p className="vacio">{children}</p>
}
