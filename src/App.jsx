import React, { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import "./style.css";
import PedidosPage from "./PedidosPage.jsx";
import InventarioPage from "./InventarioPage.jsx";
import EstadisticasPage from "./EstadisticasPage.jsx";
import InsumosPage from "./InsumosPage.jsx";


// lista inicial de productos con stock (misma estructura que InventarioPage)
const productosIniciales = [
  {
    id: 1,
    nombre: "Mantequilla maní clásico 260 g",
    categoria: "mantequilla",
    tamanio: "260 g",
    precio: 3000,
    stockActual: 10,
    stockMinimo: 5,
  },
  {
    id: 2,
    nombre: "Mantequilla maní cacao 260 g",
    categoria: "mantequilla",
    tamanio: "260 g",
    precio: 3000,
    stockActual: 8,
    stockMinimo: 5,
  },
  {
    id: 3,
    nombre: "Mantequilla maní clásico 500 g",
    categoria: "mantequilla",
    tamanio: "500 g",
    precio: 5500,
    stockActual: 6,
    stockMinimo: 3,
  },
  {
    id: 4,
    nombre: "Mantequilla maní cacao 500 g",
    categoria: "mantequilla",
    tamanio: "500 g",
    precio: 5500,
    stockActual: 6,
    stockMinimo: 3,
  },
  {
    id: 5,
    nombre: "Mantequilla maní clásico 1 kg",
    categoria: "mantequilla",
    tamanio: "1 kg",
    precio: 10000,
    stockActual: 4,
    stockMinimo: 2,
  },
  {
    id: 6,
    nombre: "Mantequilla maní cacao 1 kg",
    categoria: "mantequilla",
    tamanio: "1 kg",
    precio: 10000,
    stockActual: 4,
    stockMinimo: 2,
  },
  {
    id: 7,
    nombre: "Snicker fit",
    categoria: "barra",
    tamanio: "1 unidad",
    precio: 1500,
    stockActual: 20,
    stockMinimo: 10,
  },
  {
    id: 8,
    nombre: "Prestigio fit",
    categoria: "barra",
    tamanio: "1 unidad",
    precio: 1500,
    stockActual: 20,
    stockMinimo: 10,
  },
];

function Home() {
  const navigate = useNavigate();

  return (
    <div className="app-card">
      <header className="app-header">
        <img
          src="/peanutpuq-logo.png"
          alt="Logo PeanutPuq"
          className="app-logo"
        />
        <h1>Panel PeanutPuq</h1>
        <p>Organiza pedidos, inventario y ventas de tus snacks saludables</p>
      </header>

      <main className="home-buttons">
        <button
          className="home-button primary"
          onClick={() => navigate("/pedidos")}
        >
          Pedidos
        </button>
        <button
          className="home-button"
          onClick={() => navigate("/inventario")}
        >
          Inventario
        </button>
        <button
          className="home-button"
          onClick={() => navigate("/insumos")}
        >
          Insumos
        </button>
        <button
          className="home-button"
          onClick={() => navigate("/estadisticas")}
        >
          Estadísticas
        </button>
      </main>
    </div>
  );
}

function App() {
  // cargar productos desde localStorage si existen
  const [productos, setProductos] = useState(() => {
    const stored = window.localStorage.getItem("peanutpuq_productos");
    return stored ? JSON.parse(stored) : productosIniciales;
  });

  // guardar productos en localStorage cuando cambien
  useEffect(() => {
    window.localStorage.setItem(
      "peanutpuq_productos",
      JSON.stringify(productos)
    );
  }, [productos]);

  // función que se llamará SOLO al marcar entregado
  const descontarStock = (nombreProducto, cantidad) => {
    setProductos((prev) =>
      prev.map((prod) =>
        prod.nombre === nombreProducto
          ? {
              ...prod,
              stockActual: Math.max(prod.stockActual - cantidad, 0),
            }
          : prod
      )
    );
  };

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/pedidos"
          element={
            <PedidosPage
              productos={productos}
              descontarStock={descontarStock}
            />
          }
        />
        <Route
          path="/inventario"
          element={
            <InventarioPage
              productos={productos}
              setProductos={setProductos}
            />
          }
        />
        <Route path="/insumos" element={<InsumosPage />} />
        <Route path="/estadisticas" element={<EstadisticasPage />} />
      </Routes>
    </div>
  );
}

export default App;



