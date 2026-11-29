import PocketBase from 'pocketbase'

// Cliente único del SDK oficial de PocketBase para toda la aplicación.
export const pb = new PocketBase(import.meta.env.VITE_PB_URL || 'http://127.0.0.1:8090')

// Sin esto el SDK cancela peticiones iguales que se solapan (pasa con el tiempo real).
pb.autoCancellation(false)

// Convierte el error del servidor en un texto claro para la persona.
const CODIGOS = {
  validation_required: 'es obligatorio',
  validation_not_unique: 'ya existe en otro registro',
  validation_invalid_format: 'no tiene el formato correcto',
  validation_match_invalid: 'no tiene el formato correcto',
  validation_min_greater_equal_than_required: 'es demasiado pequeño',
  validation_max_less_equal_than_required: 'es demasiado grande',
  validation_length_out_of_range: 'tiene una longitud no válida',
  validation_min_text_constraint: 'es demasiado corto',
  validation_max_text_constraint: 'es demasiado largo',
  validation_invalid_number: 'debe ser un número',
}

const CAMPOS = {
  telefono: 'El teléfono',
  nombre: 'El nombre',
  precio_kg: 'El precio por kilo',
  vida_util_dias: 'La vida útil',
  cantidad_estimada_kg: 'La cantidad estimada',
  cantidad_kg: 'La cantidad',
  fecha_prevista: 'La fecha prevista',
  productor: 'El productor',
  producto: 'El producto',
  punto_venta: 'El punto de venta',
  lote: 'El lote',
  monto: 'El monto',
  fotos: 'Las fotos',
}

export function mensajeError(error) {
  if (!error) return ''
  if (error.status === 0) return 'No hay conexión con el servidor. Comprueba que PocketBase esté en marcha.'
  const resp = error.response || {}
  const data = resp.data || {}
  const porCampo = Object.entries(data).map(([campo, d]) =>
    d.code === 'regla_del_centro'
      ? d.message
      : `${CAMPOS[campo] || campo} ${CODIGOS[d.code] || 'no es válido'}.`,
  )
  const unicos = [...new Set(porCampo)]
  if (unicos.length) return unicos.join(' ')
  if (error.status === 403) return 'El servidor no permite esta operación.'
  if (error.status === 404) return 'El registro no existe.'
  return resp.message || 'Algo salió mal al hablar con el servidor.'
}

export function urlFoto(registro, archivo, thumb) {
  return pb.files.getURL(registro, archivo, thumb ? { thumb } : undefined)
}
