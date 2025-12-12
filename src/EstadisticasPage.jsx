import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import HeaderPeanutPuq from "./HeaderPeanutPuq";
import ExcelJS from "exceljs";
import { db } from "./firebase";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  getDocs,
  deleteDoc,
} from "firebase/firestore";

function EstadisticasPage() {
  const navigate = useNavigate();

  // fecha actual para valores por defecto
  const ahora = new Date();
  const mesActual = ahora.getMonth() + 1; // 1-12
  const anioActual = ahora.getFullYear();

  const [mesSeleccionado, setMesSeleccionado] = useState(
    mesActual.toString()
  );
  const [anioSeleccionado, setAnioSeleccionado] = useState(
    anioActual.toString()
  );

  const [historial, setHistorial] = useState([]);
  const [productos, setProductos] = useState([]);
  const [insumos, setInsumos] = useState([]);
  const [loading, setLoading] = useState(true);

  // escuchar historial, inventario e insumos desde Firestore
  useEffect(() => {
    const unsubHistorial = onSnapshot(
      collection(db, "historial"),
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setHistorial(data);
        setLoading(false);
      }
    );

    const unsubProductos = onSnapshot(
      collection(db, "inventario"),
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setProductos(data);
      }
    );

    const unsubInsumos = onSnapshot(
      collection(db, "insumos"),
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setInsumos(data);
      }
    );

    return () => {
      unsubHistorial();
      unsubProductos();
      unsubInsumos();
    };
  }, []);

  // helper precio
  const obtenerPrecioProducto = (nombreProducto) => {
    const prod = productos.find((p) => p.nombre === nombreProducto);
    return prod?.precio ?? 0;
  };

  // ------------------ FILTRO POR MES/AÑO ------------------

  const obtenerMesYAnioDeFecha = (fechaStr) => {
    if (!fechaStr) return { mes: null, anio: null };
    const separador = fechaStr.includes("/") ? "/" : "-";
    const [dia, mes, anio] = fechaStr.split(separador);
    return {
      mes: parseInt(mes, 10),
      anio: parseInt(anio, 10),
    };
  };

  const pedidosEntregadosPeriodo = useMemo(
    () =>
      historial.filter((r) => {
        const fechaTexto = r.fechaTexto || r.fecha;
        if (!fechaTexto) return false;

        const estado = (r.estado || "").toLowerCase();
        if (estado !== "entregado" && estado !== "entregada") return false;

        const { mes, anio } = obtenerMesYAnioDeFecha(fechaTexto);
        return (
          mes?.toString() === mesSeleccionado &&
          anio?.toString() === anioSeleccionado
        );
      }),
    [historial, mesSeleccionado, anioSeleccionado]
  );

  const totalPedidosPeriodo = pedidosEntregadosPeriodo.length;

  const totalMontoPeriodo = pedidosEntregadosPeriodo.reduce((acc, r) => {
    return acc + obtenerPrecioProducto(r.producto) * (r.cantidad ?? 0);
  }, 0);

  // ------------------ HISTORIAL FIJO ------------------

  const totalPedidosHistorico = historial.length;

  const totalMontoHistorico = historial.reduce((acc, r) => {
    return acc + obtenerPrecioProducto(r.producto) * (r.cantidad ?? 0);
  }, 0);

  const ventasPorProducto = historial.reduce((mapa, r) => {
    const key = r.producto;
    if (!key) return mapa;
    const precio = obtenerPrecioProducto(r.producto);
    const monto = precio * (r.cantidad ?? 0);
    if (!mapa[key]) {
      mapa[key] = { unidades: 0, monto: 0 };
    }
    mapa[key].unidades += r.cantidad ?? 0;
    mapa[key].monto += monto;
    return mapa;
  }, {});

  const productosOrdenados = Object.entries(ventasPorProducto).sort(
    (a, b) => b[1].monto - a[1].monto
  );

  // -------- Reset en Firestore --------
  const handleReset = async () => {
    if (
      !window.confirm(
        "¿Seguro que quieres restablecer todo a 0? Se borrarán pedidos e historial. El inventario y los insumos quedarán con stock 0 y mínimo 5."
      )
    )
      return;

    try {
      // borrar colección pedidos
      const pedidosSnap = await getDocs(collection(db, "pedidos"));
      const batchDeletePedidos = pedidosSnap.docs.map((d) =>
        deleteDoc(doc(db, "pedidos", d.id))
      );
      await Promise.all(batchDeletePedidos);

      // borrar colección historial
      const historialSnap = await getDocs(collection(db, "historial"));
      const batchDeleteHistorial = historialSnap.docs.map((d) =>
        deleteDoc(doc(db, "historial", d.id))
      );
      await Promise.all(batchDeleteHistorial);

      // reset inventario (stockActual 0, stockMinimo 5)
      const productosSnap = await getDocs(collection(db, "inventario"));
      const batchUpdateProductos = productosSnap.docs.map((d) =>
        updateDoc(doc(db, "inventario", d.id), {
          stockActual: 0,
          stockMinimo: 5,
        })
      );
      await Promise.all(batchUpdateProductos);

      // reset insumos (Stockactual 0, Stockminimo 5)
      const insumosSnap = await getDocs(collection(db, "insumos"));
      const batchUpdateInsumos = insumosSnap.docs.map((d) =>
        updateDoc(doc(db, "insumos", d.id), {
          Stockactual: 0,
          Stockminimo: 5,
        })
      );
      await Promise.all(batchUpdateInsumos);

      alert("Datos restablecidos en Firebase.");
    } catch (err) {
      console.error("Error al restablecer datos:", err);
      alert("No se pudo restablecer todo. Revisa la consola.");
    }
  };

  // -------- Descargar historial (Excel bonito con exceljs) --------
  const descargarHistorialExcel = async () => {
    if (!historial || historial.length === 0) {
      alert("Aún no hay historial para descargar.");
      return;
    }

    const headers = [
      { key: "id", header: "id" },
      { key: "fechaTexto", header: "fecha" },
      { key: "cliente", header: "cliente" },
      { key: "producto", header: "producto" },
      { key: "cantidad", header: "cantidad" },
      { key: "metodoEntrega", header: "metodoEntrega" },
      { key: "estado", header: "estado" },
    ];

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Historial");

    sheet.columns = headers;

    // estilo encabezados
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

    // filas de datos
    historial.forEach((r) => {
      const row = {
        id: r.id ?? "",
        fechaTexto: r.fechaTexto ?? r.fecha ?? "",
        cliente: r.cliente ?? "",
        producto: r.producto ?? "",
        cantidad: r.cantidad ?? "",
        metodoEntrega: r.metodoEntrega ?? "",
        estado: r.estado ?? "",
      };
      sheet.addRow(row);
    });

    // bordes y alineación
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

    // ancho automático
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
    link.download = "historial_peanutpuq.xlsx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // meses para el select
  const MESES = [
    { valor: "1", nombre: "Enero" },
    { valor: "2", nombre: "Febrero" },
    { valor: "3", nombre: "Marzo" },
    { valor: "4", nombre: "Abril" },
    { valor: "5", nombre: "Mayo" },
    { valor: "6", nombre: "Junio" },
    { valor: "7", nombre: "Julio" },
    { valor: "8", nombre: "Agosto" },
    { valor: "9", nombre: "Septiembre" },
    { valor: "10", nombre: "Octubre" },
    { valor: "11", nombre: "Noviembre" },
    { valor: "12", nombre: "Diciembre" },
  ];

  const ANIOS = [2025, 2026, 2027, 2028, 2029, 2030];

  return (
    <div className="page">
      <HeaderPeanutPuq />

      <h2>Estadísticas PeanutPuq</h2>
      <p>Revisa cómo van tus ventas de mantequillas y snacks.</p>

      {loading ? (
        <p>Cargando estadísticas...</p>
      ) : (
        <div className="stats-grid">
          <div className="stats-card">
            <h3>Mes seleccionado</h3>

            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                marginBottom: "0.5rem",
              }}
            >
              <select
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(e.target.value)}
              >
                {MESES.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.nombre}
                  </option>
                ))}
              </select>

              <select
                value={anioSeleccionado}
                onChange={(e) => setAnioSeleccionado(e.target.value)}
              >
                {ANIOS.map((y) => (
                  <option key={y} value={y.toString()}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <p>
              Pedidos entregados: <strong>{totalPedidosPeriodo}</strong>
            </p>
            <p>
              Monto vendido en el mes:{" "}
              <strong>
                {`$${totalMontoPeriodo.toLocaleString("es-CL")}`}
              </strong>
            </p>
          </div>

          <div className="stats-card">
            <h3>Total histórico</h3>
            <p>
              Pedidos entregados: <strong>{totalPedidosHistorico}</strong>
            </p>
            <p>
              Monto vendido total:{" "}
              <strong>
                {`$${totalMontoHistorico.toLocaleString("es-CL")}`}
              </strong>
            </p>
          </div>

          <div className="stats-card stats-card-full">
            <h3>Productos más vendidos (historial)</h3>
            {productosOrdenados.length === 0 ? (
              <p>Aún no hay ventas registradas en el historial.</p>
            ) : (
              <ul className="stats-list">
                {productosOrdenados.map(([nombre, datos]) => (
                  <li key={nombre}>
                    <span>{nombre}</span>
                    <span>
                      {datos.unidades} u ·{" "}
                      {`$${datos.monto.toLocaleString("es-CL")}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: "1rem",
          marginBottom: "1rem",
          display: "flex",
          gap: "0.75rem",
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        <button className="home-button" onClick={handleReset}>
          Restablecer todo a 0
        </button>
        <button
          className="home-button primary"
          onClick={descargarHistorialExcel}
        >
          Descargar historial (Excel)
        </button>
      </div>

      <div className="bottom-nav">
        <button className="home-button" onClick={() => navigate("/")}>
          Inicio
        </button>
        <button className="home-button" onClick={() => navigate("/pedidos")}>
          Pedidos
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
      </div>
    </div>
  );
}

export default EstadisticasPage;






