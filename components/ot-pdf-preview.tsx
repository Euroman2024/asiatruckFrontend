"use client"

import { forwardRef } from "react"
import { Card } from "@/components/ui/card"

interface OTPreviewData {
  numero: string
  fecha_ingreso: string
  fecha_salida?: string
  kilometraje?: string | number
  factura_ne_nro?: string
  estado: string
  trabajos_pendientes?: string
  /** Nombre de la empresa en mayúsculas (EUROMAN, ASIATRUK) */
  empresa?: string
  entidad?: {
    nombre?: string
    propietario?: string
    ruc?: string
    direccion?: string
    telefono?: string
    email?: string
    logo?: string
  }
  cliente: {
    nombre: string
    ruc: string
    direccion?: string
    telefono?: string
    email?: string
  }
  vehiculo: {
    marca: string
    modelo: string
    anio?: string
    color?: string
    placa: string
    chasis?: string
    numero_chasis?: string
    vin?: string
    km?: string
  }
  itemsTrabajo: Array<{
    descripcion: string
    cantidad: number
    precio_unitario: number
  }>
  itemsRepuestos: Array<{
    codigo?: string
    descripcion: string
    cantidad: number
    precio_unitario: number
  }>
  subtotal_trabajo: number
  subtotal_repuestos: number
  iva_valor: number
  total: number
}

interface OTPDFPreviewProps {
  data: OTPreviewData
}

export const OTPDFPreview = forwardRef<HTMLDivElement, OTPDFPreviewProps>(
  function OTPDFPreview({ data }, ref) {
    const fmt = (n: number) => `$${n.toFixed(2)}`
    const headerBlue = "#2980B9"
    const lightBlue = "#D6EAF8"

    return (
      <Card className="bg-white shadow-lg overflow-hidden">
        <div
          ref={ref}
          className="p-6 space-y-0"
          style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: "13px", lineHeight: 1.4 }}
        >
          {/* ====== ENCABEZADO PRINCIPAL ====== */}
          <div className="flex items-start justify-between border-b-2 border-gray-400 pb-4 mb-3">
            {/* Logo y nombre */}
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-3xl font-black tracking-tight" style={{ color: "#1a1a1a" }}>
                  <span style={{ fontFamily: "Arial Black, Arial, sans-serif", letterSpacing: "-1px" }}>
                    {(data.empresa || "EUROMAN") === "EUROMAN" ? (
                      <><span style={{ fontSize: "38px", fontWeight: 900 }}>€</span>UROMAN</>
                    ) : (
                      data.empresa
                    )}
                  </span>
                </h1>
              </div>
            </div>
            {/* Título y número */}
            <div className="text-right">
              <h2 className="text-xl font-black tracking-wide" style={{ color: "#1a1a1a" }}>
                ORDEN DE TRABAJO
              </h2>
              <div className="mt-1 inline-block border-2 border-gray-800 rounded px-4 py-1">
                <span className="text-sm font-bold text-gray-600">N° </span>
                <span className="text-lg font-black font-mono" style={{ color: "#c0392b" }}>
                  {data.numero}
                </span>
              </div>
            </div>
          </div>

          {/* ====== DATOS DEL CLIENTE Y VEHÍCULO ====== */}
          <div className="grid grid-cols-2 gap-0 mb-2">
            {/* Columna Izquierda - Cliente */}
            <div className="border border-gray-400 p-0">
              <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                <tbody>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, width: "90px", color: headerBlue }}
                    >
                      CLIENTE
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300 font-medium" colSpan={3}>
                      {data.cliente?.nombre || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      C.I./RUC
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300 font-mono" colSpan={3}>
                      {data.cliente?.ruc || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      FECHA
                    </td>
                    <td className="px-2 py-1 border-b border-r border-gray-300" style={{ width: "45%" }}>
                      <span className="font-bold text-gray-500" style={{ fontSize: "10px" }}>INGRESO </span>
                      <span className="font-medium">
                        {data.fecha_ingreso ? new Date(data.fecha_ingreso).toLocaleDateString("es-EC") : "—"}
                      </span>
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300">
                      <span className="font-bold text-gray-500" style={{ fontSize: "10px" }}>SALIDA </span>
                      <span className="font-medium">
                        {data.fecha_salida ? new Date(data.fecha_salida).toLocaleDateString("es-EC") : "—"}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      KILOMTS
                    </td>
                    <td className="px-2 py-1 font-medium" colSpan={3}>
                      {data.kilometraje || "—"} km
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Columna Derecha - Vehículo */}
            <div className="border border-l-0 border-gray-400 p-0">
              <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                <tbody>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, width: "100px", color: headerBlue }}
                    >
                      MODELO
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300 font-medium">
                      {data.vehiculo?.marca} {data.vehiculo?.modelo}
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      UNIDAD N°
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300 font-mono font-bold">
                      {data.vehiculo?.placa || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-b border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      CHASIS
                    </td>
                    <td className="px-2 py-1 border-b border-gray-300 font-mono text-[11px]">
                      {data.vehiculo?.chasis || data.vehiculo?.numero_chasis || data.vehiculo?.vin || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td
                      className="font-bold px-2 py-1 border-r border-gray-300"
                      style={{ background: lightBlue, color: headerBlue }}
                    >
                      FACT./N.E. N°
                    </td>
                    <td className="px-2 py-1 font-medium">
                      {data.factura_ne_nro || "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* ====== DETALLE DE TRABAJO ====== */}
          <div className="border border-gray-400 mb-0">
            <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: headerBlue }}>
                  <th className="text-left px-3 py-1.5 text-white font-bold border-r border-blue-400" style={{ width: "60%" }}>
                    DETALLE DE TRABAJO
                  </th>
                  <th className="text-center px-2 py-1.5 text-white font-bold border-r border-blue-400" style={{ width: "15%" }}>
                    CANTIDAD
                  </th>
                  <th className="text-right px-3 py-1.5 text-white font-bold" style={{ width: "25%" }}>
                    VALOR
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.itemsTrabajo.length > 0 ? (
                  data.itemsTrabajo.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-3 py-1.5 border-b border-r border-gray-200 font-medium">
                        {item.descripcion || "—"}
                      </td>
                      <td className="px-2 py-1.5 border-b border-r border-gray-200 text-center">
                        {item.cantidad}
                      </td>
                      <td className="px-3 py-1.5 border-b border-gray-200 text-right font-mono font-semibold">
                        {fmt(item.cantidad * item.precio_unitario)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-3 py-3 text-center text-gray-400 italic border-b border-gray-200">
                      Sin detalle de trabajo registrado
                    </td>
                  </tr>
                )}
                {/* Filas vacías para simular el formato del papel */}
                {Array.from({ length: Math.max(0, 5 - data.itemsTrabajo.length) }).map((_, i) => (
                  <tr key={`empty-t-${i}`}>
                    <td className="px-3 py-1.5 border-b border-r border-gray-100">&nbsp;</td>
                    <td className="px-2 py-1.5 border-b border-r border-gray-100">&nbsp;</td>
                    <td className="px-3 py-1.5 border-b border-gray-100">&nbsp;</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totales de Trabajo */}
            <div className="border-t border-gray-400">
              <div className="flex">
                <div className="flex-1"></div>
                <div style={{ width: "40%" }}>
                  <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                    <tbody>
                      <tr>
                        <td className="px-3 py-1 border-b border-l border-gray-300 font-bold text-right" style={{ background: lightBlue, color: headerBlue }}>
                          SUBTOTAL
                        </td>
                        <td className="px-3 py-1 border-b border-gray-300 text-right font-mono font-semibold" style={{ width: "40%" }}>
                          {fmt(data.subtotal_trabajo)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-1 border-b border-l border-gray-300 font-bold text-right" style={{ background: lightBlue, color: headerBlue }}>
                          IVA _____%
                        </td>
                        <td className="px-3 py-1 border-b border-gray-300 text-right font-mono font-semibold">
                          {fmt(data.subtotal_trabajo * 0.15)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-1 border-l border-gray-300 font-bold text-right" style={{ background: headerBlue, color: "white" }}>
                          TOTAL TRABAJO
                        </td>
                        <td className="px-3 py-1 text-right font-mono font-black text-sm">
                          {fmt(data.subtotal_trabajo * 1.15)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* ====== REPUESTOS UTILIZADOS ====== */}
          <div className="border border-t-0 border-gray-400 mb-0">
            <div className="px-3 py-1.5 font-bold text-white text-xs" style={{ background: headerBlue }}>
              REPUESTOS UTILIZADOS
            </div>
            <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr className="bg-gray-100">
                  <th className="text-center px-2 py-1 border-b border-r border-gray-300 font-bold text-gray-600" style={{ width: "8%" }}>
                    Cant.
                  </th>
                  <th className="text-left px-3 py-1 border-b border-r border-gray-300 font-bold text-gray-600" style={{ width: "47%" }}>
                    Descripción
                  </th>
                  <th className="text-left px-2 py-1 border-b border-r border-gray-300 font-bold text-gray-600" style={{ width: "25%" }}>
                    Código
                  </th>
                  <th className="text-right px-3 py-1 border-b border-gray-300 font-bold text-gray-600" style={{ width: "20%" }}>
                    Valor
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.itemsRepuestos.length > 0 ? (
                  data.itemsRepuestos.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-2 py-1.5 border-b border-r border-gray-200 text-center">
                        {item.cantidad}
                      </td>
                      <td className="px-3 py-1.5 border-b border-r border-gray-200 font-medium">
                        {item.descripcion || "—"}
                      </td>
                      <td className="px-2 py-1.5 border-b border-r border-gray-200 font-mono text-[11px] text-gray-600">
                        {item.codigo || "—"}
                      </td>
                      <td className="px-3 py-1.5 border-b border-gray-200 text-right font-mono font-semibold">
                        {fmt(item.cantidad * item.precio_unitario)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-3 py-3 text-center text-gray-400 italic border-b border-gray-200">
                      Sin repuestos registrados
                    </td>
                  </tr>
                )}
                {/* Filas vacías */}
                {Array.from({ length: Math.max(0, 4 - data.itemsRepuestos.length) }).map((_, i) => (
                  <tr key={`empty-r-${i}`}>
                    <td className="px-2 py-1.5 border-b border-r border-gray-100">&nbsp;</td>
                    <td className="px-3 py-1.5 border-b border-r border-gray-100">&nbsp;</td>
                    <td className="px-2 py-1.5 border-b border-r border-gray-100">&nbsp;</td>
                    <td className="px-3 py-1.5 border-b border-gray-100">&nbsp;</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totales de Repuestos y Total General */}
            <div className="border-t border-gray-400">
              <div className="flex">
                <div className="flex-1 px-3 py-1 text-[10px] text-gray-400 flex items-end">
                  <div>
                    <p className="font-bold text-gray-500">IMPRESO POR: {data.empresa || "EUROMAN"} SYSTEM</p>
                    <p>Generado: {new Date().toLocaleDateString("es-EC")}</p>
                  </div>
                </div>
                <div style={{ width: "40%" }}>
                  <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                    <tbody>
                      <tr>
                        <td className="px-3 py-1 border-b border-l border-gray-300 font-bold text-right" style={{ background: lightBlue, color: headerBlue }}>
                          TOTAL REPUESTOS
                        </td>
                        <td className="px-3 py-1 border-b border-gray-300 text-right font-mono font-semibold" style={{ width: "40%" }}>
                          {fmt(data.subtotal_repuestos)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-1.5 border-l border-gray-300 font-bold text-right" style={{ background: headerBlue, color: "white" }}>
                          TOTAL TRABAJO + REPUESTOS
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-black text-base" style={{ background: "#EBF5FB" }}>
                          {fmt(data.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* ====== TRABAJOS PENDIENTES ====== */}
          <div className="border border-t-0 border-gray-400">
            <div className="px-3 py-1.5 font-bold text-white text-xs" style={{ background: headerBlue }}>
              TRABAJOS Y/O REPUESTOS PENDIENTES
            </div>
            <div className="px-3 py-2 min-h-[40px] text-xs text-gray-700 italic">
              {data.trabajos_pendientes || "Sin observaciones pendientes."}
            </div>
          </div>

          {/* ====== AVISO LEGAL ====== */}
          <div className="border border-t-0 border-gray-400 px-3 py-2 text-[10px] text-gray-600 leading-tight" style={{ background: "#f8f9fa" }}>
            <p className="font-bold mb-0.5">EL PRESENTE DOCUMENTO ES CONSTANCIA DE HABER RECIBIDO LOS SERVICIOS TÉCNICOS, DE TAL FORMA ESTOS ESTÁN VERIFICADOS Y FUERON AUTORIZADOS POR EL REPRESENTANTE O EL CLIENTE, COMO TAL SE COMPROMETE A CANCELAR LOS VALORES GENERADOS:</p>
          </div>

          {/* ====== FIRMAS ====== */}
          <div className="grid grid-cols-3 gap-6 pt-8 pb-4">
            <div className="text-center">
              <div style={{ borderTop: "2px solid #555", paddingTop: 6, marginTop: 50 }}>
                <p className="text-xs font-bold text-gray-700">REPRESENTANTE AUTORIZADO</p>
              </div>
            </div>
            <div className="text-center">
              <div style={{ borderTop: "2px solid #555", paddingTop: 6, marginTop: 50 }}>
                <p className="text-xs font-bold text-gray-700">TÉCNICO TALLER {data.empresa || "EUROMAN"}</p>
              </div>
            </div>
            <div className="text-center">
              <div style={{ borderTop: "2px solid #555", paddingTop: 6, marginTop: 50 }}>
                <p className="text-xs font-bold text-gray-700">MECÁNICO RESPONSABLE</p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    )
  }
)
