import { useCallback, useState } from 'react'
import { Exito } from '../componentes/comunes'

// Hook propio para confirmar una acción en una página.
// mostrarExito('Llegada registrada') enseña el aviso; avisoExito va en el JSX.
export function useExito() {
  const [mensaje, setMensaje] = useState('')
  // La misma función en cada render: así el temporizador del aviso no se reinicia.
  const cerrar = useCallback(() => setMensaje(''), [])
  return {
    mostrarExito: setMensaje,
    avisoExito: <Exito mensaje={mensaje} alCerrar={cerrar} />,
  }
}
