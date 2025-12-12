import React, { useState, useEffect } from "react";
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
  getDocs,
  writeBatch,
} from "firebase/firestore";

function InsumosPage() {
  const navigate = useNavigate();

  const [insumos, setInsumos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [insumoEditando, setInsumoEditando] = useState(null);
  const [orden, setOrden] = useState("nombre-asc"); // nombre-asc | stock-asc | stock-desc

  const [form, setForm] = useState({
    nombre: "",
    unidad: "unidades",
    stockActual: 0,
    stockMinimo: 0,
  });

  // escuchar colección "insumos" en tiempo real
  useEffect(() => {
    const ref = collection(db, "insumos");
    setLoading(true);

    const unsub = onSnapshot(
      ref,
      (snapshot) => {
        const data = snapshot.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            nombre: raw.Insumo || "",
            unidad: raw.Unidad || "",
            stockActual: raw.Stockactual || 0,
            stockMinimo: raw.Stockminimo || 0,
          };
        });
        setInsumos(data);
        setLoading(false);
      },
      (error) => {
        console.error("Error leyendo insumos:", error);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        name === "stockActual" || name === "stockMinimo"
          ? value === "" ? "" : Number(value)
          : value,
    }));
  };

  const resetForm = () => {
    setForm({
      nombre: "",
      unidad: "unidades",
      stockActual: 0,
      stockMinimo: 0,
    });
    setInsumoEditando(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nombre) return;

    try {
      // editar
      if (insumoEditando) {
        const ref = doc(db, "insumos", insumoEditando);
        await updateDoc(ref, {
          Insumo: form.nombre,
          Unidad: form.unidad,
          Stockactual: Number(form.stockActual) || 0,
          Stockminimo: Number(form.stockMinimo) || 0,
          updatedAt: serverTimestamp(),
        });
        resetForm();
        return;
      }

      // crear nuevo
      const ref = collection(db, "insumos");
      await addDoc(ref, {
        Insumo: form.nombre,
        Unidad: form.unidad,
        Stockactual: Number(form.stockActual) || 0,
        Stockminimo: Number(form.stockMinimo) || 0,
        createdAt: serverTimestamp(),
      });
      resetForm();
    } catch (err) {
      console.error("Error guardando insumo:", err);
      alert("Ocurrió un error guardando el insumo.");
    }
  };

  const ajustarStock = async (id, delta) => {
    try {
      const insumo = insumos.find((i) => i.id === id);
      if (!insumo) return;

      const nuevoStock = Math.max(0, (insumo.stockActual || 0) + delta);
      const ref = doc(db, "insumos", id);
      await updateDoc(ref, {
        Stockactual: nuevoStock,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error ajustando stock:", err);
      alert("No se pudo ajustar el stock.");
    }
  };

  const eliminarInsumo = async (id) => {
    if (!window.confirm("¿Seguro que quieres eliminar este insumo?")) return;
    try {
      const ref = doc(db, "insumos", id);
      await deleteDoc(ref);
      if (insumoEditando === id) {
        resetForm();
      }
    } catch (err) {
      console.error("Error eliminando insumo:", err);
      alert("No se pudo eliminar el insumo.");
    }
  };

  const empezarEdicion = (insumo) => {
    setInsumoEditando(insumo.id);
    setForm({
      nombre: insumo.nombre,
      unidad: insumo.unidad,
      stockActual: insumo.stockActual,
      stockMinimo: insumo.stockMinimo,
    });
  };

  // Restablecer todos los insumos a 0
  const resetearTodosLosInsumos = async () => {
    if (
      !window.confirm(
        "¿Seguro que quieres poner el stock de todos los insumos en 0?"
      )
    )
      return;

    try {
      const ref = collection(db, "insumos");
      const snap = await getDocs(ref);

      const batch = writeBatch(db);
      snap.forEach((docSnap) => {
        const dref = doc(db, "insumos", docSnap.id);
        batch.update(dref, { Stockactual: 0, updatedAt: serverTimestamp() });
      });

      await batch.commit();
    } catch (err) {
      console.error("Error reseteando insumos:", err);
      alert("No se pudo restablecer el stock.");
    }
  };

  // exportar insumos a Excel
  const descargarInsumosExcel = async () => {
    if (!insumos || insumos.length === 0) {
      alert("No hay insumos para exportar.");
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Insumos");

    sheet.columns = [
      { key: "nombre", header: "Insumo" },
      { key: "unidad", header: "Unidad" },
      { key: "stockActual", header: "Stock actual" },
      { key: "stockMinimo", header: "Stock mínimo" },
    ];

    sheet.getRow(1).eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFB7E1CD" },
      };
      cell.font = { bold: true, color: { argb: "FF000000" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FF999999" } },
        left: { style: "thin", color: { argb: "FF999999" } },
        bottom: { style: "thin", color: { argb: "FF999999" } },
        right: { style: "thin", color: { argb: "FF999999" } },
      };
    });

    insumos.forEach((i) => {
      sheet.addRow({
        nombre: i.nombre ?? "",
        unidad: i.unidad ?? "",
        stockActual: i.stockActual ?? "",
        stockMinimo: i.stockMinimo ?? "",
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
      type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "insumos_peanutpuq.xlsx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // insumos ordenados según selección
  const insumosOrdenados = [...insumos].sort((a, b) => {
    if (orden === "nombre-asc") {
      return (a.nombre || "").localeCompare(b.nombre || "", "es");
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

      <h2>Insumos PeanutPuq</h2>
      <p>Controla frascos, ingredientes y materiales para producir.</p>

      <form className="pedido-form" onSubmit={handleSubmit}>
        <input
          type="text"
          name="nombre"
          placeholder="Nombre insumo (ej: frascos 260 g, bolsas, avena)"
          value={form.nombre}
          onChange={handleChange}
        />

        <select
          name="unidad"
          value={form.unidad}
          onChange={handleChange}
        >
          <option value="unidades">unidades</option>
          <option value="kg">kg</option>
          <option value="g">g</option>
          <option value="litros">litros</option>
          <option value="ml">ml</option>
        </select>

        <input
          type="number"
          name="stockActual"
          min="0"
          value={form.stockActual}
          onChange={handleChange}
          placeholder="Stock actual"
        />

        <input
          type="number"
          name="stockMinimo"
          min="0"
          value={form.stockMinimo}
          onChange={handleChange}
          placeholder="Stock mínimo"
        />

        <button type="submit" className="home-button primary">
          {insumoEditando ? "Guardar cambios" : "Guardar insumo"}
        </button>

        {insumoEditando && (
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

      {/* Botones superiores: Excel, reset y orden */}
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
        <div>
          <button className="home-button" onClick={descargarInsumosExcel}>
            Descargar insumos (Excel)
          </button>
          <button
            className="home-button"
            style={{ marginLeft: "0.5rem" }}
            onClick={resetearTodosLosInsumos}
          >
            Restablecer todo a 0
          </button>
        </div>

        <div>
          <span style={{ marginRight: "0.5rem" }}>Ordenar por:</span>
          <button
            className="home-button"
            onClick={() => setOrden("nombre-asc")}
          >
            Insumo (A-Z)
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
        <p>Cargando insumos...</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Insumo</th>
              <th>Unidad</th>
              <th>Stock actual</th>
              <th>Stock mínimo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {insumosOrdenados.map((i) => {
              const enAlerta =
                i.stockActual <= i.stockMinimo && i.stockMinimo > 0;

              return (
                <tr key={i.id} className={enAlerta ? "row-alerta" : ""}>
                  <td>{i.nombre}</td>
                  <td>{i.unidad}</td>
                  <td>{i.stockActual}</td>
                  <td>{i.stockMinimo}</td>
                  <td>
                    <button
                      className="stock-button plus"
                      onClick={() => ajustarStock(i.id, 1)}
                    >
                      +1
                    </button>
                    <button
                      className="stock-button minus"
                      onClick={() => ajustarStock(i.id, -1)}
                    >
                      -1
                    </button>
                    <button
                      className="stock-button"
                      onClick={() => empezarEdicion(i)}
                      title="Editar insumo"
                    >
                      ✎
                    </button>
                    <button
                      className="stock-button"
                      onClick={() => eliminarInsumo(i.id)}
                      title="Eliminar insumo"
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

      <div className="bottom-nav">
        <button className="home-button" onClick={() => navigate("/")}>
          Inicio
        </button>
        <button
          className="home-button"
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
          onClick={() => navigate("/estadisticas")}
        >
          Estadísticas
        </button>
      </div>
    </div>
  );
}

export default InsumosPage;









