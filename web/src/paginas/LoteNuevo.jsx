import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { pb } from '../lib/pb'
import { useDatos } from '../hooks/useDatos'
import { hoyInput, inputAFechaPB } from '../lib/formato'
import { Campo, Encabezado, MensajeError } from '../componentes/comunes'

// Registrar un lote que llega sin aviso (o anunciarlo por teléfono).
// Nace en "anunciado"; el código lo pone el servidor.
export default function LoteNuevo() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [fotos, setFotos] = useState([])

  const { datos } = useDatos(
    async () => ({
      productores: await pb.collection('productores').getFullList({ sort: 'nombre' }),
      productos: await pb.collection('productos').getFullList({ sort: 'nombre' }),
    }),
    ['productores', 'productos'],
  )

  async function guardar(evento) {
    evento.preventDefault()
    const form = new FormData(evento.currentTarget)
    if (fotos.length > 3) return setError('Se admiten como máximo 3 fotos.')

    const datosLote = new FormData()
    datosLote.append('productor', form.get('productor'))
    datosLote.append('producto', form.get('producto'))
    datosLote.append('cantidad_estimada_kg', form.get('cantidad'))
    datosLote.append('fecha_prevista', inputAFechaPB(form.get('fecha')))
    fotos.forEach((f) => datosLote.append('fotos', f))

    setGuardando(true)
    setError(null)
    try {
      const lote = await pb.collection('lotes').create(datosLote)
      navigate(`/lotes/${lote.id}`, { state: { creado: lote.codigo } })
    } catch (e) {
      setError(e)
      setGuardando(false)
    }
  }

  return (
    <>
      <Encabezado titulo="Registrar lote" volver={<Link to="/lotes" className="volver">Lotes</Link>} />
      <p className="nota nota--intro">
        Para una cosecha que llega sin aviso, o que el productor anuncia por teléfono. El lote queda anunciado; al
        llegar se pesa desde su ficha.
      </p>

      <form className="formulario hoja-formulario" onSubmit={guardar}>
        <Campo etiqueta="Productor" id="productor">
          <select id="productor" name="productor" required defaultValue={params.get('productor') || ''}>
            <option value="" disabled>Elige un productor</option>
            {datos?.productores.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre} ({p.codigo})</option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Producto" id="producto">
          <select id="producto" name="producto" required defaultValue="">
            <option value="" disabled>Elige un producto</option>
            {datos?.productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Cantidad estimada (kg)" id="cantidad">
          <input id="cantidad" name="cantidad" type="number" min="0.01" step="0.01" required inputMode="decimal" />
        </Campo>
        <Campo etiqueta="Fecha prevista de llegada" id="fecha">
          <input id="fecha" name="fecha" type="date" min={hoyInput()} defaultValue={hoyInput()} required />
        </Campo>
        <Campo etiqueta="Fotos del lote (opcional, hasta 3)" id="fotos" ayuda="JPG, PNG o WEBP, de 5 MB como máximo cada una.">
          <input
            id="fotos"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) => setFotos([...e.target.files].slice(0, 3))}
          />
        </Campo>
        {fotos.length > 0 && (
          <ul className="fotos-previa">
            {fotos.map((f) => (
              <li key={f.name}><img src={URL.createObjectURL(f)} alt={`Foto ${f.name}`} /></li>
            ))}
          </ul>
        )}
        <MensajeError error={error} />
        <div className="formulario__acciones">
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Registrar lote'}</button>
          <Link to="/lotes" className="boton boton--linea">Cancelar</Link>
        </div>
      </form>
    </>
  )
}
