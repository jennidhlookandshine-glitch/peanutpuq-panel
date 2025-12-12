import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import HeaderPeanutPuq from "./HeaderPeanutPuq";
import { db } from "./firebase";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

const estados = ["pendiente", "entregado", "cancelado"];
const metodosEntrega = ["retiro", "delivery", "feria"];

const productosDisponibles = [
  "Mantequilla maní clásico 260 g",
  "Mantequilla maní cacao 260 g",
  "Mantequilla maní clásico 500 g",
  "Mantequilla maní cacao 500 g",
  "Mantequilla maní clásico 1 kg",
  "Mantequilla maní cacao 1 kg",
  "Snicker fit",
  "Prestigio fit",
];

function PedidosPage() {
  const navigate = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loadingPedidos, setLoadingPedidos] = useState(true);
  const [loadingProductos, setLoadingProductos] = useState(true);

  const [form, setForm] = useState({
    cliente: "",
    producto: "",
    cantidad: 1,
    metodoEntrega: "retiro",
    estado: "pendiente",
    direccion: "",
  });

  // escuchar productos desde Firestore (para precio y stock) -> colección "inventario"
  useEffect(() => {
    const ref = collection(db, "inventario");
    const unsub = onSnapshot(
      ref,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setProductos(data);
        setLoadingProductos(false);
      },
      (error) => {
        console.error("Error leyendo inventario:", error);
        setLoadingProductos(false);
      }
    );
    return () => unsub();
  }, []);

  // escuchar pedidos desde Firestore
  useEffect(() => {
    const ref = collection(db, "pedidos");
    const unsub = onSnapshot(
      ref,
      (snapshot) => {
        const data = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...d.data(),
          }))
          .sort((a, b) => {
            const fa = a.createdAt?.toMillis?.() ?? 0;
            const fb = b.createdAt?.toMillis?.() ?? 0;
            return fb - fa;
          });
        setPedidos(data);
        setLoadingPedidos(false);
      },
      (error) => {
        console.error("Error leyendo pedidos:", error);
        setLoadingPedidos(false);
      }
    );
    return () => unsub();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "cantidad" ? Number(value) : value,
    }));
  };

  // producto seleccionado en inventario (desde Firestore)
  const productoInventarioSeleccionado = useMemo(
    () => productos.find((p) => p.nombre === form.producto),
    [productos, form.producto]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.cliente || !form.producto || form.cantidad <= 0) return;
    if (!productoInventarioSeleccionado) {
      alert("Ese producto no existe en el inventario de Firebase.");
      return;
    }

    if (form.cantidad > (productoInventarioSeleccionado.stockActual || 0)) {
      alert("No hay stock suficiente para este producto");
      return;
    }

    try {
      const ref = collection(db, "pedidos");
      await addDoc(ref, {
        cliente: form.cliente,
        producto: form.producto,
        cantidad: form.cantidad,
        metodoEntrega: form.metodoEntrega,
        estado: "pendiente",
        direccion: form.direccion,
        fechaTexto: new Date().toLocaleDateString("es-CL"),
        createdAt: serverTimestamp(),
      });

      setForm({
        cliente: "",
        producto: "",
        cantidad: 1,
        metodoEntrega: "retiro",
        estado: "pendiente",
        direccion: "",
      });
    } catch (err) {
      console.error("Error creando pedido:", err);
      alert("Ocurrió un error guardando el pedido.");
    }
  };

  const descontarStockEnFirebase = async (nombreProducto, cantidad) => {
    try {
      const prod = productos.find((p) => p.nombre === nombreProducto);
      if (!prod) return;

      const nuevoStock = Math.max(0, (prod.stockActual || 0) - cantidad);
      const refProd = doc(db, "inventario", prod.id);
      await updateDoc(refProd, {
        stockActual: nuevoStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error descontando stock:", err);
    }
  };

  const devolverStockEnFirebase = async (nombreProducto, cantidad) => {
    try {
      const prod = productos.find((p) => p.nombre === nombreProducto);
      if (!prod) return;

      const nuevoStock = (prod.stockActual || 0) + cantidad;
      const refProd = doc(db, "inventario", prod.id);
      await updateDoc(refProd, {
        stockActual: nuevoStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error devolviendo stock:", err);
    }
  };

  const guardarEnHistorial = async (pedido) => {
    try {
      const ref = collection(db, "historial");
      await addDoc(ref, {
        pedidoId: pedido.id,
        fechaTexto: pedido.fechaTexto,
        cliente: pedido.cliente,
        producto: pedido.producto,
        cantidad: pedido.cantidad,
        metodoEntrega: pedido.metodoEntrega,
        estado: "entregado",
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error guardando historial:", err);
    }
  };

  const cambiarEstado = async (id, nuevoEstado) => {
    const pedido = pedidos.find((p) => p.id === id);
    if (!pedido) return;

    try {
      const ref = doc(db, "pedidos", id);

      // pendiente -> entregado
      if (nuevoEstado === "entregado" && pedido.estado !== "entregado") {
        await descontarStockEnFirebase(pedido.producto, pedido.cantidad);
        await guardarEnHistorial(pedido);
      }

      // entregado -> cancelado
      if (nuevoEstado === "cancelado" && pedido.estado === "entregado") {
        await devolverStockEnFirebase(pedido.producto, pedido.cantidad);
      }

      await updateDoc(ref, {
        estado: nuevoEstado,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error cambiando estado:", err);
      alert("No se pudo cambiar el estado del pedido.");
    }
  };

  const eliminarPedido = async (id) => {
    if (!window.confirm("¿Seguro que quieres eliminar este pedido?")) return;
    try {
      const ref = doc(db, "pedidos", id);
      await deleteDoc(ref);
    } catch (err) {
      console.error("Error eliminando pedido:", err);
      alert("No se pudo eliminar el pedido.");
    }
  };

  const obtenerPrecioProducto = (nombreProducto) => {
    const prod = productos.find((p) => p.nombre === nombreProducto);
    return prod?.precio ?? 0;
  };

  return (
    <div className="page">
      <HeaderPeanutPuq />

      <h2>Pedidos PeanutPuq</h2>
      <p>Registra los pedidos de mantequillas y snacks.</p>

      <form className="pedido-form" onSubmit={handleSubmit}>
        <input
          type="text"
          name="cliente"
          placeholder="Nombre cliente"
          value={form.cliente}
          onChange={handleChange}
        />

        <div>
          <select
            name="producto"
            value={form.producto}
            onChange={handleChange}
          >
            <option value="">Selecciona un producto</option>
            {productosDisponibles.map((prod) => (
              <option key={prod} value={prod}>
                {prod}
              </option>
            ))}
          </select>

          {productoInventarioSeleccionado && (
            <p className="stock-hint">
              Stock disponible: {productoInventarioSeleccionado.stockActual}{" "}
              unidades
            </p>
          )}
        </div>

        <input
          type="number"
          name="cantidad"
          min="1"
          value={form.cantidad}
          onChange={handleChange}
        />

        <select
          name="metodoEntrega"
          value={form.metodoEntrega}
          onChange={handleChange}
        >
          {metodosEntrega.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {form.metodoEntrega === "delivery" && (
          <input
            type="text"
            name="direccion"
            placeholder="Dirección de entrega"
            value={form.direccion}
            onChange={handleChange}
          />
        )}

        <button type="submit" className="home-button primary">
          Guardar pedido
        </button>
      </form>

      {loadingPedidos || loadingProductos ? (
        <p>Cargando pedidos...</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Producto</th>
              <th>Cant.</th>
              <th>Método</th>
              <th>Estado</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((p) => {
              const precio = obtenerPrecioProducto(p.producto);
              const total = precio * p.cantidad;

              return (
                <tr key={p.id}>
                  <td>{p.fechaTexto}</td>
                  <td>{p.cliente}</td>
                  <td>{p.producto}</td>
                  <td>{p.cantidad}</td>
                  <td>
                    {p.metodoEntrega}
                    {p.metodoEntrega === "delivery" && p.direccion
                      ? ` - ${p.direccion}`
                      : ""}
                  </td>
                  <td>{p.estado}</td>
                  <td>
                    {total > 0
                      ? `$${total.toLocaleString("es-CL")}`
                      : "-"}
                  </td>
                  <td>
                    {p.estado === "pendiente" && (
                      <>
                        <button
                          className="stock-button plus"
                          onClick={() => cambiarEstado(p.id, "entregado")}
                        >
                          Marcar entregado
                        </button>
                        <button
                          className="stock-button"
                          onClick={() => cambiarEstado(p.id, "cancelado")}
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                    {p.estado !== "pendiente" && (
                      <span className={`estado-pill estado-${p.estado}`}>
                        {p.estado}
                      </span>
                    )}
                    <button
                      className="stock-button"
                      onClick={() => eliminarPedido(p.id)}
                      title="Eliminar pedido"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* botones de navegación inferiores */}
      <div className="bottom-nav">
        <button className="home-button" onClick={() => navigate("/")}>
          Inicio
        </button>
        <button
          className="home-button"
          onClick={() => navigate("/inventario")}
        >
          Inventario
        </button>
        <button className="home-button" onClick={() => navigate("/insumos")}>
          Insumos
        </button>
        <button
          className="home-button"
          onClick={() => navigate("/estadisticas")}
        >
          Estadísticas
        </button>
      </div>
    </div>
  );
}

export default PedidosPage;
