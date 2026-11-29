import { NavLink, Link, Outlet } from 'react-router'
import { useState } from 'react'
import { useConexion } from '../hooks/useDatos'

const SECCIONES = [
  { a: '/', texto: 'Resumen del día' },
  { a: '/lotes', texto: 'Lotes' },
  { a: '/inventario', texto: 'Inventario' },
  { a: '/despachos', texto: 'Despachos' },
  { a: '/productores', texto: 'Productores' },
  { a: '/productos', texto: 'Productos y precios' },
  { a: '/puntos-venta', texto: 'Puntos de venta' },
]

// Estructura común: la tapa (menú) y la hoja (contenido de cada página).
export default function Libreta() {
  const conectado = useConexion()
  const [menuAbierto, setMenuAbierto] = useState(false)

  return (
    <div className="libreta">
      {/* Filtro SVG que da a los sellos su textura de tinta irregular */}
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id="tinta">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="ruido" />
          <feDisplacementMap in="SourceGraphic" in2="ruido" scale="2.2" />
        </filter>
      </svg>

      <header className="tapa">
        <Link to="/" className="tapa__marca" onClick={() => setMenuAbierto(false)}>
          <span className="tapa__nombre">AgroAcopio</span>
          <span className="tapa__sub">Centro de acopio de la cooperativa</span>
        </Link>
        <button
          className="tapa__menu"
          aria-expanded={menuAbierto}
          aria-controls="menu-principal"
          onClick={() => setMenuAbierto((v) => !v)}
        >
          {menuAbierto ? 'Cerrar' : 'Menú'}
        </button>
        <nav id="menu-principal" className={`tapa__nav${menuAbierto ? ' abierto' : ''}`} aria-label="Secciones">
          <Link to="/lotes/nuevo" className="boton boton--tapa" onClick={() => setMenuAbierto(false)}>
            Registrar lote
          </Link>
          <ul>
            {SECCIONES.map((s) => (
              <li key={s.a}>
                <NavLink to={s.a} end={s.a === '/'} onClick={() => setMenuAbierto(false)}>
                  {s.texto}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="hoja" id="contenido">
        {!conectado && (
          <p className="aviso aviso--fijo" role="alert">
            Sin conexión con el servidor. Lo que ves puede estar desactualizado y no se pueden guardar cambios.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
