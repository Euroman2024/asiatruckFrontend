"use client"

import { Button } from "@/components/ui/button"
import { ArrowLeft, Download, Printer } from "lucide-react"
import Link from "next/link"
import { ProformaPDFPreview } from "@/components/proforma-pdf-preview"
import { useEffect, useState, useRef } from "react"
import { useParams } from "next/navigation"
import { apiProformas, apiClientes, apiVehiculos, apiProformaItems, apiRepuestos, apiEntidades } from "@/lib/api"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"
import autoTable from "jspdf-autotable"
import { PDFDownloadLink, pdf } from "@react-pdf/renderer";
import { ProformaPDFDocument } from "@/components/ProformaPDFDocument";
import * as XLSX from 'xlsx';

export default function ProformaPreviewPage() {
  const params = useParams()
  const [proforma, setProforma] = useState<any>(null)
  const [cliente, setCliente] = useState<any>(null)
  const [vehiculo, setVehiculo] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [repuestos, setRepuestos] = useState<any[]>([])
  const [entidad, setEntidad] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const pdfRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailToSend, setEmailToSend] = useState("");
  const [sending, setSending] = useState(false);
  const [emailResult, setEmailResult] = useState<string | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const id = Array.isArray(params.id) ? params.id[0] : params.id;
        if (!id) {
          setError("ID de proforma no válido");
          setLoading(false);
          return;
        }
        const data = await apiProformas.get(id)
        console.log('Preview - Proforma data:', data)
        setProforma(data)
        if (data.cliente_id) {
          console.log('Preview - Fetching client with ID:', data.cliente_id)
          try {
            const clientResponse = await apiClientes.get(data.cliente_id)
            console.log('Preview - Client response received:', clientResponse)
            
            // Handle both formats: response.cliente or direct response
            const clientData = clientResponse?.cliente || clientResponse
            console.log('Preview - Processed client data:', clientData)
            setCliente(clientData)
          } catch (clientError) {
            console.error('Preview - Error fetching client:', clientError)
            setCliente(null)
          }
        } else {
          console.log('Preview - No cliente_id found in proforma data')
        }
        if (data.vehiculo_id) {
          console.log('Preview - Fetching vehicle with ID:', data.vehiculo_id)
          try {
            const vehiculoResponse = await apiVehiculos.get(data.vehiculo_id)
            console.log('Preview - Vehicle response received:', vehiculoResponse)
            
            // Handle both formats: response.vehiculo or direct response
            const vehiculoData = vehiculoResponse?.vehiculo || vehiculoResponse
            console.log('Preview - Processed vehicle data:', vehiculoData)
            setVehiculo(vehiculoData)
          } catch (vehicleError) {
            console.error('Preview - Error fetching vehicle:', vehicleError)
            setVehiculo(null)
          }
        } else {
          console.log('Preview - No vehiculo_id found in proforma data')
        }
        if (data.entidad_id) {
          const ent = await apiEntidades.get(data.entidad_id)
          setEntidad(ent)
        }
        const itemsData = await apiProformaItems.list(id)
        setItems(itemsData)
        setRepuestos(await apiRepuestos.list())
      } catch (e: any) {
        console.error('Preview - Error fetching proforma data:', e)
        setError("No se pudo cargar la proforma")
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [params.id])

  const handleDownloadPDF = async () => {
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" })
    // Captura la cabecera y datos principales como imagen
    if (headerRef.current) {
      const canvas = await html2canvas(headerRef.current, { scale: 2 })
      const imgData = canvas.toDataURL("image/png")
      // Calcula el ancho disponible en PDF (A4: 595pt ancho, márgenes 40)
      const pageWidth = pdf.internal.pageSize.getWidth() - 80
      const imgProps = pdf.getImageProperties(imgData)
      const imgWidth = pageWidth
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width
      pdf.addImage(imgData, "PNG", 40, 40, imgWidth, imgHeight)
      // Tabla de repuestos y servicios con autoTable justo debajo
      autoTable(pdf, {
        startY: 40 + imgHeight + 16,
        head: [["No. Item", "Descripción", "Cant.", "P. Unit.", "Total"]],
  body: pdfData.items.map((item: any, index: number) => [
          index + 1,
          item.descripcion,
          item.cantidad,
          `$${item.precioUnitario.toFixed(2)}`,
          `$${item.precioTotal.toFixed(2)}`
        ]),
        styles: { 
          fontSize: 9,
          cellPadding: 3,
          lineColor: [200, 200, 200],
          lineWidth: 0.1,
        },
        headStyles: { 
          fillColor: [240, 240, 240], 
          textColor: 30,
          fontStyle: 'bold',
          halign: 'center'
        },
        columnStyles: { 
          0: { halign: 'center', cellWidth: 60 }, // No. Item
          1: { halign: 'left', cellWidth: 200 },   // Descripción
          2: { halign: 'center', cellWidth: 60 },  // Cantidad
          3: { halign: 'right', cellWidth: 80 },   // P. Unit.
          4: { halign: 'right', cellWidth: 80 }    // Total
        },
        theme: 'grid',
        margin: { left: 40, right: 40 },
        pageBreak: 'auto', // Permitir saltos de página automáticos
        rowPageBreak: 'avoid', // Evitar cortar filas por la mitad
        showHead: 'everyPage', // Mostrar encabezado en cada página
        tableWidth: 'wrap',
        didDrawPage: (data) => {
          // Obtener información sobre la tabla actual
          const tableFinished = data.table.body.length === 0 || 
                               (data.cursor && data.cursor.y + 60 < pdf.internal.pageSize.getHeight() - 100);
          
          // Solo agregar totales en la última página cuando la tabla haya terminado
          if (tableFinished && data.pageNumber === pdf.getNumberOfPages() && data.cursor) {
            const finalY = data.cursor.y;
            const pageHeight = pdf.internal.pageSize.getHeight();
            
            // Verificar si hay espacio suficiente, si no, crear nueva página
            const spaceNeeded = 150; // Espacio para totales + notas + firmas
            let startY = finalY + 20;
            
            if (startY + spaceNeeded > pageHeight - 60) {
              pdf.addPage();
              startY = 60;
            }
            
            // Totales
            pdf.setFontSize(11);
            pdf.setFont('helvetica', 'normal');
            pdf.text(`Subtotal: $${pdfData.subtotal.toFixed(2)}`, 400, startY);
            pdf.text(`IVA (15%): $${pdfData.iva.toFixed(2)}`, 400, startY + 15);
            pdf.setFontSize(13);
            pdf.setFont('helvetica', 'bold');
            pdf.text(`TOTAL: $${pdfData.total.toFixed(2)}`, 400, startY + 35);
            
            // Notas
            pdf.setFontSize(10);
            pdf.setFont('helvetica', 'bold');
            pdf.text("NOTA IMPORTANTE:", 40, startY + 10);
            pdf.setFont('helvetica', 'normal');
            const splitNota = pdf.splitTextToSize(pdfData.notaAviso || '', 320);
            pdf.text(splitNota, 40, startY + 25);
            
            const notaHeight = splitNota.length * 12;
            pdf.setFont('helvetica', 'bold');
            pdf.text("TÉRMINOS Y CONDICIONES:", 40, startY + 35 + notaHeight);
            pdf.setFont('helvetica', 'normal');
            const splitTerminos = pdf.splitTextToSize(pdfData.aviso || '', 320);
            pdf.text(splitTerminos, 40, startY + 50 + notaHeight);
            
            // Firmas
            const firmasY = Math.min(startY + 100 + notaHeight, pageHeight - 50);
            pdf.setFont('helvetica', 'normal');
            pdf.line(60, firmasY - 5, 140, firmasY - 5); // Línea firma cliente
            pdf.line(250, firmasY - 5, 330, firmasY - 5); // Línea firma autorizado
            pdf.text('FIRMA DEL CLIENTE', 80, firmasY + 10);
            pdf.text('AUTORIZADO POR', 270, firmasY + 10);
            pdf.setFontSize(8);
            pdf.text(`CI: ${pdfData.cliente?.ruc || ''}`, 80, firmasY + 20);
            pdf.text(pdfData.entidad?.propietario || '', 270, firmasY + 20);
          }
        }
      })
      pdf.save(`proforma-${pdfData.numero}.pdf`)
    }
  }

  // Función para exportar a Excel
  const handleExportExcel = () => {
    if (!pdfData || !pdfData.items) return;

    // Crear un nuevo workbook
    const wb = XLSX.utils.book_new();

    // Crear array para los datos con el diseño similar al preview
    const wsData = [];
    let currentRow = 0;

    // CABECERA DE EMPRESA (centrada)
    wsData.push(['', '', '', '', '']); // Fila vacía
    wsData.push(['', '', pdfData.entidad?.nombre || '', '', '']); 
    wsData.push(['', '', `Propietario: ${pdfData.entidad?.propietario || ''}`, '', '']);
    wsData.push(['', '', `RUC: ${pdfData.entidad?.ruc || ''}`, '', '']);
    wsData.push(['', '', pdfData.entidad?.direccion || '', '', '']);
    wsData.push(['', '', `Tel: ${pdfData.entidad?.telefono || ''} | Email: ${pdfData.entidad?.email || ''}`, '', '']);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // TÍTULO PROFORMA
    wsData.push(['', '', 'PROFORMA', '', '']);
    wsData.push(['', `Número: ${pdfData.numero || ''}`, '', `Fecha: ${pdfData.fecha ? new Date(pdfData.fecha).toLocaleDateString('es-ES') : ''}`, '']);
    wsData.push(['', '', '', '', '']); // Fila vacía    // DATOS DEL CLIENTE Y VEHÍCULO (lado a lado)
    wsData.push(['DATOS DEL CLIENTE', '', '', 'DATOS DEL VEHÍCULO', '']);
    wsData.push([`Nombre: ${pdfData.cliente?.nombre || ''}`, '', '', `Marca: ${pdfData.vehiculo?.marca || ''}`, '']);
    wsData.push([`RUC/CI: ${pdfData.cliente?.ruc || ''}`, '', '', `Modelo: ${pdfData.vehiculo?.modelo || ''}`, '']);
    wsData.push([`Dirección: ${pdfData.cliente?.direccion || ''}`, '', '', `Año: ${pdfData.vehiculo?.anio || ''}`, '']);
    wsData.push([`Teléfono: ${pdfData.cliente?.telefono || ''}`, '', '', `Color: ${pdfData.vehiculo?.color || ''}`, '']);
    wsData.push([`Email: ${pdfData.cliente?.email || ''}`, '', '', `Placa: ${pdfData.vehiculo?.placa || ''}`, '']);
    wsData.push([`Regional: ${pdfData.regional || ''}`, '', '', `Kilometraje: ${pdfData.vehiculo?.km || ''} km`, '']);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // DESCRIPCIÓN DEL TRABAJO
    wsData.push(['DESCRIPCIÓN DEL TRABAJO', '', '', '', '']);
    wsData.push([pdfData.descripcion || '', '', '', '', '']);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // TABLA DE ITEMS
    wsData.push(['No. Item', 'Descripción', 'Cant.', 'P. Unit.', 'Total']);
    
    // Items
    pdfData.items.forEach((item: any, index: number) => {
      wsData.push([
        index + 1,
        item.descripcion || '',
        item.cantidad || 0,
        parseFloat(item.precioUnitario || 0),
        parseFloat(item.precioTotal || 0)
      ]);
    });

    wsData.push(['', '', '', '', '']); // Fila vacía

    // RESUMEN (alineado a la derecha)
    wsData.push(['', '', '', 'Subtotal:', parseFloat(pdfData.subtotal || 0)]);
    wsData.push(['', '', '', 'IVA (15%):', parseFloat(pdfData.iva || 0)]);
    wsData.push(['', '', '', 'TOTAL:', parseFloat(pdfData.total || 0)]);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // NOTA IMPORTANTE
    wsData.push(['NOTA IMPORTANTE:', '', '', '', '']);
    wsData.push([pdfData.notaAviso || '', '', '', '', '']);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // TÉRMINOS Y CONDICIONES
    wsData.push(['TÉRMINOS Y CONDICIONES:', '', '', '', '']);
    wsData.push([pdfData.aviso || '', '', '', '', '']);
    wsData.push(['', '', '', '', '']); // Fila vacía

    // FIRMAS
    wsData.push(['', '', '', '', '']);
    wsData.push(['_____________________', '', '', '_____________________', '']);
    wsData.push(['FIRMA DEL CLIENTE', '', '', 'AUTORIZADO POR', '']);
    wsData.push([`CI: ${pdfData.cliente?.ruc || ''}`, '', '', pdfData.entidad?.propietario || '', '']);

    // Crear worksheet
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Configurar anchos de columna
    ws['!cols'] = [
      { wch: 25 }, // Columna A - Información izquierda
      { wch: 30 }, // Columna B - Descripción
      { wch: 15 }, // Columna C - Centro/Cantidad  
      { wch: 20 }, // Columna D - Información derecha/P.Unit
      { wch: 15 }  // Columna E - Total
    ];

    // Aplicar estilos y formato
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:E50');
    
    // Encontrar la fila donde empieza la tabla de items
    let tableStartRow = -1;
    for (let i = 0; i < wsData.length; i++) {
      if (wsData[i][0] === 'No. Item') {
        tableStartRow = i + 1; // +1 porque las filas en Excel empiezan en 1
        break;
      }
    }

    // Configurar formato para celdas específicas
    if (tableStartRow > 0) {
      // Encabezados de tabla en negrita (simulado con formato)
      for (let col = 0; col <= 4; col++) {
        const cellRef = XLSX.utils.encode_cell({ r: tableStartRow - 1, c: col });
        if (!ws[cellRef]) ws[cellRef] = { v: '' };
        ws[cellRef].s = {
          font: { bold: true },
          fill: { fgColor: { rgb: 'F1F3F4' } },
          alignment: { horizontal: 'center' }
        };
      }
    }

    // Formato para títulos principales
    const titleCells = ['A10', 'D10']; // DATOS DEL CLIENTE, DATOS DEL VEHÍCULO
    titleCells.forEach(cell => {
      if (ws[cell]) {
        ws[cell].s = {
          font: { bold: true },
          fill: { fgColor: { rgb: 'E3F2FD' } }
        };
      }
    });

    // Centrar el título PROFORMA
    const proformaTitleRow = wsData.findIndex(row => row[2] === 'PROFORMA') + 1;
    if (proformaTitleRow > 0) {
      const cellRef = XLSX.utils.encode_cell({ r: proformaTitleRow - 1, c: 2 });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          font: { bold: true, sz: 16 },
          alignment: { horizontal: 'center' }
        };
      }
    }

    // Formato para el nombre de la empresa (centrado y en negrita)
    const empresaNameRow = 2; // Fila donde está el nombre de la empresa
    const empresaCell = XLSX.utils.encode_cell({ r: empresaNameRow - 1, c: 2 });
    if (ws[empresaCell]) {
      ws[empresaCell].s = {
        font: { bold: true, sz: 14 },
        alignment: { horizontal: 'center' }
      };
    }

    // Formato para información de la empresa (centrado)
    for (let row = 3; row <= 6; row++) {
      const cellRef = XLSX.utils.encode_cell({ r: row - 1, c: 2 });
      if (ws[cellRef]) {
        ws[cellRef].s = {
          alignment: { horizontal: 'center' }
        };
      }
    }

    // Formato para totales
    const totalRows = wsData.length - 8; // Aproximadamente donde están los totales
    for (let i = totalRows; i < wsData.length - 5; i++) {
      const cellRef = XLSX.utils.encode_cell({ r: i, c: 4 });
      if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
        ws[cellRef].s = {
          numFmt: '"$"#,##0.00',
          font: wsData[i][3] === 'TOTAL:' ? { bold: true } : undefined
        };
      }
    }

    // Formato de moneda para la columna de totales en la tabla
    if (tableStartRow > 0) {
      for (let row = tableStartRow; row < tableStartRow + pdfData.items.length; row++) {
        // Precio unitario
        const unitPriceCell = XLSX.utils.encode_cell({ r: row, c: 3 });
        if (ws[unitPriceCell]) {
          ws[unitPriceCell].s = { numFmt: '"$"#,##0.00' };
        }
        // Total
        const totalCell = XLSX.utils.encode_cell({ r: row, c: 4 });
        if (ws[totalCell]) {
          ws[totalCell].s = { numFmt: '"$"#,##0.00' };
        }
      }
    }

    // Agregar worksheet al workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Proforma');

    // Generar y descargar el archivo
    XLSX.writeFile(wb, `proforma-${pdfData.numero || 'documento'}.xlsx`);
  };

  // Nueva función para enviar el PDF generado por correo
  async function handleSendEmailWithPDF() {
    setSending(true);
    setEmailResult(null);
    try {
      if (!pdfDataForDownload) {
        setEmailResult("No se pudo generar el PDF");
        setSending(false);
        setShowEmailModal(false);
        setShowResultModal(true);
        return;
      }
      // Generar el PDF con @react-pdf/renderer
      const pdfInstance = pdf(<ProformaPDFDocument data={pdfDataForDownload} />);
      const pdfBlob = await pdfInstance.toBlob();
      const formData = new FormData();
      formData.append("pdf", pdfBlob, `proforma_${pdfDataForDownload.numero || "documento"}.pdf`);
      formData.append("email", emailToSend);
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/repuestos/api_enviar_proforma.php`, {
        method: "POST",
        headers: {
          'ngrok-skip-browser-warning': 'any'
        },
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        setEmailResult("Correo enviado correctamente.");
      } else {
        setEmailResult(data.error || "No se pudo enviar el correo.");
      }
    } catch (e) {
      setEmailResult("Error de red o del servidor.");
    } finally {
      setSending(false);
      setShowEmailModal(false);
      setShowResultModal(true);
    }
  }

  if (loading) return <div className="p-8 text-center">Cargando...</div>
  if (error || !proforma) return <div className="p-8 text-center text-red-500">{error || "Proforma no encontrada"}</div>

  // Transformar datos para el PDF

  const pdfData = proforma
    ? {
        ...proforma,
        cliente: cliente || {
          nombre: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: ""
        },
        vehiculo: vehiculo || {
          marca: "",
          modelo: "",
          anio: "",
          color: "",
          placa: "",
          km: ""
        },
        items: (items || []).map(item => ({
          ...item,
          codigo: item.codigo || (item.repuesto?.codigo ?? ""),
          descripcion: item.descripcion || (item.repuesto?.descripcion ?? ""),
          cantidad: Number(item.cantidad) || 0,
          precioUnitario: Number(item.precioUnitario) || Number(item.precio_unitario) || 0,
          precioTotal: Number(item.precioTotal) || Number(item.precio_total) || 0
        })),
        entidad: entidad || {
          nombre: "",
          propietario: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: "",
          logo: ""
        },        subtotal: Number(proforma.subtotal) || 0,
        iva: Number(proforma.iva) || 0,
        total: Number(proforma.total) || 0,
  notaAviso: proforma.notaAviso || proforma.nota_aviso || proforma.notaimportante || "",
        aviso: proforma.aviso || "",
        regional: proforma.regional || ""
      }
    : null;

  // Construir el objeto pdfData igual que para el preview visual
  const pdfDataForDownload = proforma
    ? {
        ...proforma,
        cliente: cliente || {
          nombre: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: ""
        },
        vehiculo: vehiculo || {
          marca: "",
          modelo: "",
          anio: "",
          color: "",
          placa: "",
          km: ""
        },
        items: (items || []).map(item => ({
          ...item,
          codigo: item.codigo || (item.repuesto?.codigo ?? ""),
          descripcion: item.descripcion || (item.repuesto?.descripcion ?? ""),
          cantidad: Number(item.cantidad) || 0,
          precioUnitario: Number(item.precioUnitario) || Number(item.precio_unitario) || 0,
          precioTotal: Number(item.precioTotal) || Number(item.precio_total) || 0
        })),
        entidad: entidad || {
          nombre: "",
          propietario: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: "",
          logo: ""
        },        subtotal: Number(proforma.subtotal) || 0,
        iva: Number(proforma.iva) || 0,
        total: Number(proforma.total) || 0,
        notaAviso: proforma.notaAviso || proforma.nota_aviso || "",
        aviso: proforma.aviso || "",
        regional: proforma.regional || ""
      }
    : null;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header con controles */}
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-10">
        <div className="container flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/proformas/${proforma?.id || (Array.isArray(params.id) ? params.id[0] : params.id)}`}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Volver
              </Button>
            </Link>
            <h1 className="text-lg font-semibold">Vista Previa - {pdfData.numero}</h1>
          </div>
      {/* Modal para enviar por correo */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-lg w-full max-w-md">
            <h2 className="text-lg font-bold mb-2">Enviar proforma por correo</h2>
            <input
              type="email"
              className="border p-2 w-full mb-2"
              placeholder="Correo destinatario"
              value={emailToSend}
              onChange={e => setEmailToSend(e.target.value)}
              disabled={sending}
            />
            <div className="flex gap-2 mt-2">
              <Button onClick={handleSendEmailWithPDF} className="flex-1" disabled={sending || !emailToSend}>
                {sending ? "Enviando..." : "Enviar"}
              </Button>
              <Button onClick={() => setShowEmailModal(false)} className="flex-1" variant="outline" disabled={sending}>
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de resultado del envío de correo */}
      {showResultModal && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-lg w-full max-w-md text-center">
            <h2 className="text-lg font-bold mb-4">Resultado del envío</h2>
            <div className="mb-4 text-base">{emailResult}</div>
            <Button onClick={() => setShowResultModal(false)} autoFocus>Aceptar</Button>
          </div>
        </div>
      )}
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
              <Printer className="mr-2 h-4 w-4 text-blue-500" />
              Imprimir
            </Button>
            {pdfDataForDownload && (
              <PDFDownloadLink
                document={<ProformaPDFDocument data={pdfDataForDownload} />}
                fileName={`proforma_${pdfDataForDownload.numero || "documento"}.pdf`}
                className="inline-flex items-center px-4 py-2 text-sm font-medium border border-gray-300 rounded-md hover:bg-gray-100 transition-colors text-green-700"
              >
                <Download className="mr-2 h-4 w-4 text-green-500" />
                Descargar PDF
              </PDFDownloadLink>
            )}
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <svg xmlns="http://www.w3.org/2000/svg" className="mr-2 h-4 w-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Descargar Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowEmailModal(true)}>
              <svg xmlns="http://www.w3.org/2000/svg" className="mr-2 h-4 w-4 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              Enviar por correo
            </Button>
          </div>
        </div>
      </div>

      {/* Vista previa del PDF */}
      <div className="container py-8">
        <div className="max-w-4xl mx-auto" ref={pdfRef}>
          {/* Pasa el ref de la cabecera a ProformaPDFPreview */}
          <ProformaPDFPreview data={pdfData} ref={headerRef} />
        </div>
      </div>
    </div>
  )
}
