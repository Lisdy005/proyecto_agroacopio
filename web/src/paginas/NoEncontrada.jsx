import { Link } from 'react-router'

export default function NoEncontrada() {
  return (
    <div className="no-encontrada">
      <span className="sello sello--cancelado sello--grande">Página arrancada</span>
      <h1>Esta hoja no está en la libreta</h1>
      <p>La dirección no corresponde a ninguna sección del panel.</p>
      <Link to="/" className="boton">Volver al resumen del día</Link>
    </div>
  )
}
