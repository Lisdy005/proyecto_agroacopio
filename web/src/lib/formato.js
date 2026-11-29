// Formatos y constantes compartidas por las páginas.

const numero = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: 'always' })
const moneda = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })

export const kg = (n) => `${numero.format(Number(n) || 0)} kg`
export const dinero = (n) => `${moneda.format(Number(n) || 0)} CUP`
export const cifra = (n) => numero.format(Number(n) || 0)

// PocketBase guarda las fechas como "2026-11-29 19:09:48.932Z" (UTC).
export const aFecha = (s) => (s ? new Date(String(s).replace(' ', 'T')) : null)

const fmtFecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const fmtFechaHora = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const fmtDia = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const fecha = (s) => (s ? fmtFecha.format(aFecha(s)) : '—')
export const fechaHora = (s) => (s ? fmtFechaHora.format(aFecha(s)) : '—')
export const diaLargo = (d = new Date()) => {
  const t = fmtDia.format(d)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Fechas "de calendario" (fecha prevista): se guardan a las 12:00 UTC para que
// no cambien de día por la zona horaria.
export const fechaCalendario = (s) =>
  s ? new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(aFecha(s)) : '—'
export const hoyInput = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export const inputAFechaPB = (yyyyMmDd) => `${yyyyMmDd} 12:00:00.000Z`

// Días que faltan para un vencimiento (negativo si ya pasó).
export function diasHasta(s) {
  if (!s) return null
  return (aFecha(s).getTime() - Date.now()) / 86400000
}

// Texto por días de calendario: "vence mañana" aunque falten 13 horas.
export function textoVencimiento(s) {
  if (!s) return '—'
  const v = aFecha(s)
  if (v.getTime() <= Date.now()) return 'vencido'
  const inicio = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const dias = Math.round((inicio(v) - inicio(new Date())) / 86400000)
  if (dias === 0) return 'vence hoy'
  if (dias === 1) return 'vence mañana'
  return `vence en ${dias} días`
}

export const POR_VENCER_DIAS = 2

export const ETAPAS = [
  { id: 'anunciado', nombre: 'Anunciado' },
  { id: 'recibido', nombre: 'Recibido' },
  { id: 'en_control', nombre: 'En control' },
  { id: 'aceptado', nombre: 'Aceptado' },
  { id: 'rechazado', nombre: 'Rechazado' },
  { id: 'cancelado', nombre: 'Cancelado' },
]
export const nombreEtapa = (id) => ETAPAS.find((e) => e.id === id)?.nombre || id

export const FACTOR = { A: 1, B: 0.7, C: 0.4 }

// Escapa un texto para usarlo dentro de un filtro de PocketBase.
export const comillas = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
