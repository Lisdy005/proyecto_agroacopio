import { useCallback, useEffect, useRef, useState } from 'react'
import { pb } from '../lib/pb'

// Carga datos con `cargar()` y los vuelve a pedir cuando el servidor avisa de
// un cambio en cualquiera de las `colecciones` (tiempo real de PocketBase).
// Así el panel refleja lo que hace otra persona sin recargar la página.
export function useDatos(cargar, colecciones, dependencias = []) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const cargarRef = useRef(cargar)

  // Siempre usar la versión más reciente de `cargar` (con los filtros actuales).
  useEffect(() => {
    cargarRef.current = cargar
  })

  const refrescar = useCallback(async () => {
    try {
      const nuevos = await cargarRef.current()
      setDatos(nuevos)
      setError(null)
    } catch (e) {
      setError(e)
    }
  }, [])

  // Primera carga, y de nuevo cuando cambian los filtros.
  useEffect(() => {
    refrescar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refrescar, ...dependencias])

  // Suscripción a los cambios, con su limpieza al salir de la página.
  const claves = colecciones.join(',')
  useEffect(() => {
    let activo = true
    let espera
    const cancelar = []
    const alCambiar = () => {
      clearTimeout(espera)
      espera = setTimeout(refrescar, 120) // agrupa varios avisos seguidos
    }
    for (const c of claves.split(',')) {
      pb.collection(c)
        .subscribe('*', alCambiar)
        .then((desuscribir) => (activo ? cancelar.push(desuscribir) : desuscribir()))
        .catch(() => {})
    }
    return () => {
      activo = false
      clearTimeout(espera)
      cancelar.forEach((d) => d())
    }
  }, [claves, refrescar])

  return { datos, error, refrescar, cargando: datos === null && !error }
}

// Comprueba cada pocos segundos si el servidor responde.
export function useConexion() {
  const [conectado, setConectado] = useState(true)
  useEffect(() => {
    let activo = true
    const probar = async () => {
      try {
        await pb.health.check()
        if (activo) setConectado(true)
      } catch {
        if (activo) setConectado(false)
      }
    }
    probar()
    const id = setInterval(probar, 8000)
    return () => {
      activo = false
      clearInterval(id)
    }
  }, [])
  return conectado
}
