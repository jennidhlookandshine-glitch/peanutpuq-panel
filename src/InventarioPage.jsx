import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import HeaderPeanutPuq from "./HeaderPeanutPuq";
import ExcelJS from "exceljs";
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

function InventarioPage() {
  const navigate = useNavigate();

  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);

  // producto que se está editando (id firestore) o null
  const [productoEditando, setProductoEditando] = useState(null);

  // orden de la tabla
  const [orden, setOrden] = useState("nombre-asc"); // nombre-asc | stock-asc | stock-desc

  // formulario
  const [form, setForm] = useState({
    nombre: "",
    tamanio: "",
    precio: "",
    stockActual: 0,
    stockMinimo: 0,
  });

  // escuchar en tiempo real la colección "inventario"
  useEffect(() => {
    const ref = collection(db, "inventario");
    setLoading(true);

    const unsub = onSnapshot(
      ref,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setProductos(data);
        setLoading(false);
      },
      (error) => {
        console.error("Error leyendo inventario:", error);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "precio" || name === "stockActual" || name === "stockMinimo") {
      setForm((prev) => ({
        ...prev,
        [name]: value === "" ? "" : Number(value),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const resetForm = () => {
    setForm({
      nombre: "",
      tamanio: "",
      precio: "",
      stockActual: 0,
      stockMinimo: 0,
    });
    setProductoEditando(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre) return;

    try {
      // modo edición
      if (productoEditando) {
        const ref = doc(db, "inventario", productoEditando);
        await updateDoc(ref, {
          nombre: form.nombre,
          tamanio: form.tamanio,
          precio:
            form.precio === "" || isNaN(form.precio)
              ? null
              : Number(form.precio),
          stockActual: Number(form.stockActual) || 0,
          stockMinimo: Number(form.stockMinimo) || 0,
          updatedAt: serverTimestamp(),
        });
        resetForm();
        return;
      }

      // modo crear
      const ref = collection(db, "inventario");
      await addDoc(ref, {
        nombre: form.nombre,
        tamanio: form.tamanio,
        precio:
          form.precio === "" || isNaN(form.precio)
            ? null
            : Number(form.precio),
        stockActual: Number(form.stockActual) || 0,
        stockMinimo: Number(form.stockMinimo) || 0,
        createdAt: serverTimestamp(),
      });
      resetForm();
    } catch (err) {
      console.error("Error guardando producto:", err);
      alert("Ocurrió un error guardando el producto.");
    }
  };

  const cambiarStock = async (id, delta) => {
    try {
      const prod = productos.find((p) => p.id === id);
      if (!prod) return;

      const nuevoStock = Math.max(0, (prod.stockActual || 0) + delta);
      const ref = doc(db, "inventario", id);
      await updateDoc(ref, {
        stockActual: nuevoStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error cambiando stock:", err);
      alert("No se pudo actualizar el stock.");
    }
  };

  const empezarEdicion = (prod) => {
    setProductoEditando(prod.id);
    setForm({
      nombre: prod.nombre || "",
      tamanio: prod.tamanio || "",
      precio: prod.precio ?? "",
      stockActual: prod.stockActual ?? 0,
      stockMinimo: prod.stockMinimo ?? 0,
    });
  };

  const eliminarProducto = async (id) => {
    if (!window.confirm("¿Seguro que quieres eliminar este producto?")) return;
    try {
      const ref = doc(db, "inventario", id);
      await deleteDoc(ref);
      if (productoEditando === id) {
        resetForm();
      }
    } catch (err) {
      console.error("Error eliminando producto:", err);
      alert("No se pudo eliminar el producto.");
    }
  };

  // exportar inventario a Excel
  const descargarInventarioExcel = async () => {
    if (!productos || productos.length === 0) {
      alert("No hay productos para exportar.");
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Inventario");

    sheet.columns = [
      { key: "nombre", header: "Producto" },
      { key: "tamanio", header: "Tamaño" },
      { key: "precio", header: "Precio" },
      { key: "stockActual", header: "Stock actual" },
      { key: "stockMinimo", header: "Stock mínimo" },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF4B87D" },
      };
      cell.font = { bold: true, color: { argb: "FF264653" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FF999999" } },
        left: { style: "thin", color: { argb: "FF999999" } },
        bottom: { style: "thin", color: { argb: "FF999999" } },
        right: { style: "thin", color: { argb: "FF999999" } },
      };
    });

    productos.forEach((p) => {
      sheet.addRow({
        nombre: p.nombre ?? "",
        tamanio: p.tamanio ?? "",
        precio: p.precio ?? "",
        stockActual: p.stockActual ?? "",
        stockMinimo: p.stockMinimo ?? "",
      });
    });

    sheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFDDDDDD" } },
          left: { style: "thin", color: { argb: "FFDDDDDD" } },
          bottom: { style: "thin", color: { argb: "FFDDDDDD" } },
          right: { style: "thin", color: { argb: "FFDDDDDD" } },
        };
        if (rowNumber > 1) {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });
    });

    sheet.columns.forEach((column) => {
      let maxLength = 0;
      column.eachCell({ includeEmpty: true }, (cell) => {
        const value = cell.value ? cell.value.toString() : "";
        maxLength = Math.max(maxLength, value.length);
      });
      column.width = maxLength + 2;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "inventario_peanutpuq.xlsx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // productos ordenados según selección
  const productosOrdenados = [...productos].sort((a, b) => {
    if (orden === "nombre-asc") {
      // primero por nombre
      const cmpNombre = (a.nombre || "").localeCompare(b.nombre || "", "es");
      if (cmpNombre !== 0) return cmpNombre;

      // si el nombre es igual, por tamaño (numérico cuando se pueda)
      const tamA = (a.tamanio || "").toString();
      const tamB = (b.tamanio || "").toString();
      return tamA.localeCompare(tamB, "es", { numeric: true });
    }
    if (orden === "stock-asc") {
      return (a.stockActual || 0) - (b.stockActual || 0);
    }
    if (orden === "stock-desc") {
      return (b.stockActual || 0) - (a.stockActual || 0);
    }
    return 0;
  });

  return (
    <div className="page">
      <HeaderPeanutPuq />

      <h2>Inventario PeanutPuq</h2>
      <p>Revisa y ajusta el stock de mantequillas y snacks.</p>

      {/* Formulario para crear / editar producto */}
      <form className="pedido-form" onSubmit={handleSubmit}>
        <input
          type="text"
          name="nombre"
          placeholder="Nombre producto (ej: Mantequilla maní clásico 260 g)"
          value={form.nombre}
          onChange={handleChange}
        />

        <input
          type="text"
          name="tamanio"
          placeholder="Tamaño (ej: 260 g, 1 kg, 1 unidad)"
          value={form.tamanio}
          onChange={handleChange}
        />

        <input
          type="number"
          name="precio"
          min="0"
          placeholder="Precio (ej: 3000)"
          value={form.precio}
          onChange={handleChange}
        />

        <input
          type="number"
          name="stockActual"
          min="0"
          placeholder="Stock actual"
          value={form.stockActual}
          onChange={handleChange}
        />

        <input
          type="number"
          name="stockMinimo"
          min="0"
          placeholder="Stock mínimo"
          value={form.stockMinimo}
          onChange={handleChange}
        />

        <button type="submit" className="home-button primary">
          {productoEditando ? "Guardar cambios" : "Guardar producto"}
        </button>

        {productoEditando && (
          <button
            type="button"
            className="home-button"
            style={{ marginLeft: "0.5rem" }}
            onClick={resetForm}
          >
            Cancelar
          </button>
        )}
      </form>

      {/* Botón para descargar inventario en Excel */}
      <div
        style={{
          marginBottom: "1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <button className="home-button" onClick={descargarInventarioExcel}>
          Descargar inventario (Excel)
        </button>

        <div>
          <span style={{ marginRight: "0.5rem" }}>Ordenar por:</span>
          <button
            className="home-button"
            onClick={() => setOrden("nombre-asc")}
          >
            Producto (A-Z)
          </button>
          <button
            className="home-button"
            style={{ marginLeft: "0.25rem" }}
            onClick={() => setOrden("stock-asc")}
          >
            Stock ↑
          </button>
          <button
            className="home-button"
            style={{ marginLeft: "0.25rem" }}
            onClick={() => setOrden("stock-desc")}
          >
            Stock ↓
          </button>
        </div>
      </div>

      {loading ? (
        <p>Cargando productos...</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Tamaño</th>
              <th>Precio</th>
              <th>Stock actual</th>
              <th>Stock mínimo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {productosOrdenados.map((prod) => (
              <tr
                key={prod.id}
                className={
                  prod.stockActual <= prod.stockMinimo ? "row-low-stock" : ""
                }
              >
                <td>{prod.nombre}</td>
                <td>{prod.tamanio}</td>
                <td>
                  {prod.precio != null
                    ? `$${prod.precio.toLocaleString("es-CL")}`
                    : "-"}
                </td>
                <td>{prod.stockActual}</td>
                <td>{prod.stockMinimo}</td>
                <td>
                  <button
                    className="stock-button"
                    onClick={() => cambiarStock(prod.id, -1)}
                  >
                    -1
                  </button>
                  <button
                    className="stock-button plus"
                    onClick={() => cambiarStock(prod.id, +1)}
                  >
                    +1
                  </button>
                  <button
                    className="stock-button"
                    onClick={() => empezarEdicion(prod)}
                    title="Editar producto"
                  >
                    ✎
                  </button>
                  <button
                    className="stock-button"
                    onClick={() => eliminarProducto(prod.id)}
                    title="Eliminar producto"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* botones de navegación inferiores */}
      <div className="bottom-nav">
        <button className="home-button" onClick={() => navigate("/")}>
          Inicio
        </button>
        <button className="home-button" onClick={() => navigate("/pedidos")}>
          Pedidos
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

export default InventarioPage;





