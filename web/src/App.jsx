import { Routes, Route } from 'react-router'
import Libreta from './componentes/Libreta'
import Resumen from './paginas/Resumen'
import Lotes from './paginas/Lotes'
import LoteNuevo from './paginas/LoteNuevo'
import LoteFicha from './paginas/LoteFicha'
import Inventario from './paginas/Inventario'
import Despachos from './paginas/Despachos'
import Productores from './paginas/Productores'
import ProductorFicha from './paginas/ProductorFicha'
import Productos from './paginas/Productos'
import PuntosVenta from './paginas/PuntosVenta'
import PuntoVentaFicha from './paginas/PuntoVentaFicha'
import NoEncontrada from './paginas/NoEncontrada'

// Todas las rutas en un solo lugar. Libreta es el diseño común (menú + hoja)
// y cada página se dibuja dentro de su <Outlet />.
export default function App() {
  return (
    <Routes>
      <Route element={<Libreta />}>
        <Route index element={<Resumen />} />
        <Route path="lotes">
          <Route index element={<Lotes />} />
          <Route path="nuevo" element={<LoteNuevo />} />
          <Route path=":id" element={<LoteFicha />} />
        </Route>
        <Route path="inventario" element={<Inventario />} />
        <Route path="despachos" element={<Despachos />} />
        <Route path="productores">
          <Route index element={<Productores />} />
          <Route path=":id" element={<ProductorFicha />} />
        </Route>
        <Route path="productos" element={<Productos />} />
        <Route path="puntos-venta">
          <Route index element={<PuntosVenta />} />
          <Route path=":id" element={<PuntoVentaFicha />} />
        </Route>
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  )
}
