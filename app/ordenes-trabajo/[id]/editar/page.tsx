"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Plus, Trash2, Save, Wrench, Clock, X, AlertCircle, History as HistoryIcon, CheckCircle } from "lucide-react"
import Link from "next/link"
import React, { useEffect, useState, useRef } from "react"
import ReactDOM from "react-dom"
import { useRouter } from "next/navigation"
import { 
  apiClientes, 
  apiVehiculos, 
  apiOrdenesTrabajo, 
  apiOrdenTrabajoItems,
  apiRepuestos 
} from "@/lib/api"
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface ItemOT {
  id: number;
  repuesto_id: number | null;
  codigo: string;
  descripcion: string;
  cantidad: number;
  precio: number;
}

import { use } from "react";

export default function EditarOrdenTrabajoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const targetId = parseInt(id);
  const [ordenOriginal, setOrdenOriginal] = useState<any>(null);
  const [version, setVersion] = useState<number>(1);
  const [showVersionDialog, setShowVersionDialog] = useState(false);

  const router = useRouter()
  const { toast } = useToast()
  
  // Estados de datos maestros
  const [clientes, setClientes] = useState<any[]>([])
  const [vehiculos, setVehiculos] = useState<any[]>([])
  const [repuestosInventario, setRepuestosInventario] = useState<any[]>([])
  
  // Estados del formulario
  const [numero, setNumero] = useState("")
  const [clienteId, setClienteId] = useState("")
  const [vehiculoId, setVehiculoId] = useState("")
  const [clienteSeleccionado, setClienteSeleccionado] = useState<any>(null)
  const [vehiculoSeleccionado, setVehiculoSeleccionado] = useState<any>(null)
  const [fechaIngreso, setFechaIngreso] = useState(new Date().toISOString().split('T')[0])
  const [kilometraje, setKilometraje] = useState("")
  const [facturaNENro, setFacturaNENro] = useState("")
  const [trabajosPendientes, setTrabajosPendientes] = useState("")
  
  // Modal Nuevo Cliente
  const [showNuevoClienteModal, setShowNuevoClienteModal] = useState(false)
  const [loadingNuevoCliente, setLoadingNuevoCliente] = useState(false)
  const [errorNuevoCliente, setErrorNuevoCliente] = useState("")
  const [habilitarVehiculoModal, setHabilitarVehiculoModal] = useState(true)
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '', ruc: '', direccion: '', telefono: '', email: ''
  })
  const [nuevoVehiculo, setNuevoVehiculo] = useState({
    marca: '', modelo: '', anio: '', placa: '', color: ''
  })

  // === INICIO DE LÓGICA ESTILO PROFORMA === //
  
  const [items, setItems] = useState<ItemOT[]>([])
  
  // Referencias para navegación por teclado
  const cellRefs = useRef<(HTMLInputElement | null)[][]>([])
  const [selectedCell, setSelectedCell] = useState<{row: number, col: number} | null>(null)
  const [editingCell, setEditingCell] = useState<{row: number, col: number} | null>(null)

  // Buscador de repuestos
  const [codigoActivoIdx, setCodigoActivoIdx] = useState<number | null>(null)
  const [codigoBusqueda, setCodigoBusqueda] = useState("")
  const [dropdownPos, setDropdownPos] = useState<{top: number, left: number, width: number} | null>(null)

  // Inicializar refs
  useEffect(() => {
    cellRefs.current = items.map(() => Array(4).fill(null))
  }, [items.length])

  // UI States
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [vehiculosFiltrados, setVehiculosFiltrados] = useState<any[]>([])

  useEffect(() => {
    fetchData()
  }, [id])

  const fetchData = async () => {
    try {
      const [resOrden, resItems, resClientes, resVehiculos, resRepuestos] = await Promise.all([
        apiOrdenesTrabajo.get(targetId),
        apiOrdenTrabajoItems.list(targetId),
        apiClientes.list(),
        apiVehiculos.list(),
        apiRepuestos.list()
      ])

      setOrdenOriginal(resOrden)
      setVersion(resOrden.version || 1)
      setNumero(resOrden.numero)
      setClienteId(String(resOrden.cliente_id))
      setVehiculoId(String(resOrden.vehiculo_id))
      setFechaIngreso(resOrden.fecha_ingreso ? resOrden.fecha_ingreso.split('T')[0] : '')
      setKilometraje(String(resOrden.kilometraje || ''))
      setFacturaNENro(resOrden.factura_ne_nro || '')
      setTrabajosPendientes(resOrden.trabajos_pendientes || '')
      
      setClientes(resClientes)
      setVehiculos(resVehiculos)
      setRepuestosInventario(resRepuestos)

      const itemsCargados = resItems.map((i: any) => {
        let descripcionFinal = i.descripcion || "";
        let codigoFinal = i.codigo || "";
        if (i.tipo === 'repuesto' && i.repuesto_id) {
          const r = resRepuestos.find((r: any) => String(r.id) === String(i.repuesto_id));
          if (r) {
            descripcionFinal = r.descripcion;
            codigoFinal = r.codigo;
          }
        }
        return {
          id: i.id,
          repuesto_id: i.repuesto_id || null,
          codigo: codigoFinal,
          descripcion: descripcionFinal,
          cantidad: parseFloat(i.cantidad) || 0,
          precio: parseFloat(i.precio_unitario || i.precio) || 0
        };
      });
      setItems(itemsCargados.length > 0 ? itemsCargados : []);
    } catch (error) {
      console.error("Error al cargar datos:", error)
      toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (clienteId) {
      const cliente = clientes.find(c => String(c.id) === clienteId)
      setClienteSeleccionado(cliente)
      const filtrados = vehiculos.filter(v => String(v.cliente_id) === clienteId)
      setVehiculosFiltrados(filtrados)
      if (!filtrados.find(v => String(v.id) === vehiculoId)) {
        setVehiculoId("") 
        setVehiculoSeleccionado(null)
      }
    } else {
      setClienteSeleccionado(null)
      setVehiculosFiltrados([])
      setVehiculoId("")
      setVehiculoSeleccionado(null)
    }
  }, [clienteId, clientes, vehiculos])

  useEffect(() => {
    if (vehiculoId) {
      const vehiculo = vehiculos.find(v => String(v.id) === vehiculoId)
      setVehiculoSeleccionado(vehiculo)
    } else {
      setVehiculoSeleccionado(null)
    }
  }, [vehiculoId, vehiculos])

  // Lógica de tabla (navegación y manipulación)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, colIndex: number) => {
    switch (e.key) {
      case 'Enter':
        e.preventDefault()
        if (colIndex < 3) {
          setSelectedCell({row: rowIndex, col: colIndex + 1})
          focusCell(rowIndex, colIndex + 1)
        } else if (rowIndex < items.length - 1) {
          setSelectedCell({row: rowIndex + 1, col: 0})
          focusCell(rowIndex + 1, 0)
        } else {
          agregarNuevaFila()
        }
        break
      case 'ArrowUp':
        e.preventDefault()
        if (rowIndex > 0) {
          setSelectedCell({row: rowIndex - 1, col: colIndex})
          focusCell(rowIndex - 1, colIndex)
        }
        break
      case 'ArrowDown':
        e.preventDefault()
        if (rowIndex < items.length - 1) {
          setSelectedCell({row: rowIndex + 1, col: colIndex})
          focusCell(rowIndex + 1, colIndex)
        } else {
          agregarNuevaFila()
        }
        break
      case 'Tab':
        e.preventDefault()
        if (e.shiftKey) {
          if (colIndex > 0) {
            setSelectedCell({row: rowIndex, col: colIndex - 1})
            focusCell(rowIndex, colIndex - 1)
          } else if (rowIndex > 0) {
            setSelectedCell({row: rowIndex - 1, col: 3})
            focusCell(rowIndex - 1, 3)
          }
        } else {
          if (colIndex < 3) {
            setSelectedCell({row: rowIndex, col: colIndex + 1})
            focusCell(rowIndex, colIndex + 1)
          } else if (rowIndex < items.length - 1) {
            setSelectedCell({row: rowIndex + 1, col: 0})
            focusCell(rowIndex + 1, 0)
          } else {
            agregarNuevaFila()
          }
        }
        break
    }
  }

  const focusCell = (row: number, col: number) => {
    setTimeout(() => {
      if (cellRefs.current[row] && cellRefs.current[row][col]) {
        cellRefs.current[row][col]?.focus()
      }
    }, 0)
  }

  const agregarNuevaFila = () => {
    const nuevaFila: ItemOT = {
      id: Date.now(),
      repuesto_id: null,
      codigo: '',
      descripcion: '',
      cantidad: 1,
      precio: 0
    }
    setItems(prev => [...prev, nuevaFila])
    setTimeout(() => {
      setSelectedCell({row: items.length, col: 0})
      focusCell(items.length, 0)
    }, 0)
  }

  const agregarFilaEnPosicion = (pos: number) => {
    const nuevaFila: ItemOT = {
      id: Date.now(),
      repuesto_id: null,
      codigo: '',
      descripcion: '',
      cantidad: 1,
      precio: 0
    }
    setItems(prev => [
      ...prev.slice(0, pos),
      nuevaFila,
      ...prev.slice(pos)
    ])
    setTimeout(() => {
      setSelectedCell({ row: pos, col: 0 })
      focusCell(pos, 0)
    }, 0)
  }

  const eliminarItem = (id: number) => {
    setItems(prev => prev.filter(i => i.id !== id))
  }

  // Totales
  const subtotal = items.reduce((acc, item) => acc + (item.cantidad * item.precio), 0)
  const ivaValor = subtotal * 0.15
  const totalGeneral = subtotal + ivaValor


  const handleGuardarClick = () => {
    if (!numero || !clienteId || !vehiculoId) {
      toast({ title: "Error", description: "Por favor complete los campos obligatorios.", variant: "destructive" })
      return
    }
    setShowVersionDialog(true)
  }

  const guardarOrden = async (esNuevaVersion: boolean) => {
    setShowVersionDialog(false)
    setSaving(true)
    try {
      const itemsAguardar = items.filter(i => (i.descripcion && i.descripcion.trim() !== "") || i.cantidad > 0);
      const subtotalTrabajoLocal = itemsAguardar.filter(i => !i.repuesto_id).reduce((acc, i) => acc + (i.cantidad * i.precio), 0);
      const subtotalRepuestosLocal = itemsAguardar.filter(i => !!i.repuesto_id).reduce((acc, i) => acc + (i.cantidad * i.precio), 0);
      const subtotalLocal = itemsAguardar.reduce((acc, item) => acc + (item.cantidad * item.precio), 0)
      const ivaValorLocal = subtotalLocal * 0.15
      const totalGeneralLocal = subtotalLocal + ivaValorLocal

      const ordenData = {
        numero,
        cliente_id: parseInt(clienteId),
        vehiculo_id: parseInt(vehiculoId),
        fecha_ingreso: fechaIngreso,
        kilometraje: parseInt(kilometraje) || 0,
        factura_ne_nro: facturaNENro,
        trabajos_pendientes: trabajosPendientes,
        subtotal_trabajo: subtotalTrabajoLocal,
        subtotal_repuestos: subtotalRepuestosLocal,
        subtotal: subtotalLocal,
        iva: ivaValorLocal,
        total: totalGeneralLocal,
        estado: 'activo',
        version: esNuevaVersion ? version + 1 : version
      }

      await apiOrdenesTrabajo.update(targetId, ordenData)

      // Eliminar items anteriores
      const currentItems = await apiOrdenTrabajoItems.list(targetId)
      for (const item of currentItems) {
        if (item.id) await apiOrdenTrabajoItems.delete(item.id)
      }

      // Guardar nuevos items
      for (const item of itemsAguardar) {
        await apiOrdenTrabajoItems.create({
          orden_id: targetId,
          tipo: item.repuesto_id ? 'repuesto' : 'trabajo',
          repuesto_id: item.repuesto_id || null,
          codigo: item.codigo || "",
          descripcion: String(item.descripcion || ""),
          cantidad: item.cantidad,
          precio_unitario: item.precio,
          precio: item.precio
        });
      }

      toast({ title: "¡Éxito!", description: "Orden actualizada correctamente." })
      window.location.href = '/ordenes-trabajo'
    } catch (error) {
      console.error("Error al guardar:", error)
      toast({ title: "Error", description: "No se pudo actualizar la orden.", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }
  if (loading) return <div className="flex items-center justify-center min-h-screen bg-[#e8f1fa]">Cargando...</div>

  return (
    <div className="min-h-screen h-full w-full bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa] bg-fixed py-8">
      <div className="container max-w-6xl mx-auto px-4">
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6 flex items-center gap-6">
          <Link href="/ordenes-trabajo">
            <Button variant="outline" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-3xl">📝</div>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Editar Orden #{ordenOriginal?.numero}</h1>
              <p className="text-blue-600 text-sm">Actualice los datos de la orden de trabajo</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-4 space-y-8">
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-lg font-bold text-slate-800">Información Básica</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-[#1246a4] font-bold text-xs uppercase">Número de Orden</Label>
                    <Input 
                      placeholder="Ej: 0019296" 
                      value={numero} 
                      onChange={(e) => setNumero(e.target.value)}
                      className="h-11 font-bold text-lg focus:ring-2 focus:ring-[#1246a4]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[#1246a4] font-bold text-xs uppercase">Kilometraje</Label>
                    <Input 
                      placeholder="Ej: 45000" 
                      value={kilometraje} 
                      onChange={(e) => setKilometraje(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <Label className="text-[#1246a4] font-bold text-xs uppercase">Cliente *</Label>
                        <div className="flex gap-2">
                          <Select onValueChange={setClienteId} value={clienteId}>
                            <SelectTrigger className="h-10">
                              <SelectValue placeholder="Seleccionar cliente" />
                            </SelectTrigger>
                            <SelectContent>
                              {clientes.map(c => (
                                <SelectItem key={c.id} value={String(c.id)}>{c.nombre}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm"
                            className="h-10 px-3"
                            onClick={() => setShowNuevoClienteModal(true)}
                          >
                            + Nuevo
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-sm font-medium">Vehículo (opcional)</Label>
                        <Select onValueChange={setVehiculoId} value={vehiculoId} disabled={!clienteId}>
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder={clienteId ? "Seleccionar vehículo" : "Sin vehículos disponibles"} />
                          </SelectTrigger>
                          <SelectContent>
                            {vehiculosFiltrados.map(v => (
                              <SelectItem key={v.id} value={String(v.id)}>{v.marca} {v.modelo} - {v.placa}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[#1246a4] font-bold text-xs uppercase">Fecha de Ingreso</Label>
                    <Input type="date" value={fechaIngreso} onChange={(e) => setFechaIngreso(e.target.value)} className="h-11" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[#1246a4] font-bold text-xs uppercase">Fact./N.E. Nº</Label>
                    <Input 
                      value={facturaNENro} 
                      onChange={(e) => setFacturaNENro(e.target.value)} 
                      className="h-11" 
                      placeholder="Ej: 001-001-000001"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Lista de Items estilo Excel (Migrado de Proformas) */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
                <div>
                  <CardTitle className="text-xl font-semibold text-slate-800">📋 Items de la Orden de Trabajo</CardTitle>
                  <p className="text-sm text-slate-600 mt-1">
                    {items.length} items • Use las flechas para navegar • Enter para editar • Tab para avanzar
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-white">
                    Total: ${totalGeneral.toFixed(2)}
                  </Badge>
                  <Button size="sm" onClick={() => agregarFilaEnPosicion(items.length)} className="bg-green-600 hover:bg-green-700">
                    <Plus className="h-4 w-4 mr-1" />
                    Agregar Fila
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="relative">
                  {/* Estilos CSS para hacer la tabla más parecida a Excel */}
                  <style jsx>{`
                    .excel-table {
                      border-collapse: separate;
                      border-spacing: 0;
                      width: 100%;
                      background: white;
                    }
                    .excel-cell {
                      border: 1px solid #d1d5db;
                      border-right: none;
                      border-bottom: none;
                      position: relative;
                      padding: 0;
                      margin: 0;
                      height: 42px;
                      min-height: 42px;
                      background: white;
                      transition: all 0.1s ease;
                    }
                    .excel-cell:last-child {
                      border-right: 1px solid #d1d5db;
                    }
                    .excel-cell.selected {
                      background: #dbeafe !important;
                      border: 2px solid #2563eb !important;
                      z-index: 10;
                    }
                    .excel-cell.editing {
                      background: white !important;
                      border: 2px solid #059669 !important;
                      z-index: 20;
                    }
                    .excel-input {
                      width: 100%;
                      height: 100%;
                      border: none;
                      background: transparent;
                      padding: 8px 12px;
                      font-size: 14px;
                      line-height: 1.4;
                      outline: none;
                      resize: none;
                    }
                    .excel-input:focus {
                      background: rgba(59, 130, 246, 0.05);
                      outline: none;
                    }
                    .excel-header {
                      background: linear-gradient(to bottom, #f8fafc, #e2e8f0);
                      border: 1px solid #cbd5e1;
                      font-weight: 600;
                      font-size: 13px;
                      color: #475569;
                      text-align: center;
                      padding: 12px 8px;
                      position: sticky;
                      top: 0;
                      z-index: 30;
                    }
                    .row-number {
                      background: linear-gradient(to right, #f1f5f9, #e2e8f0);
                      border: 1px solid #cbd5e1;
                      border-right: none;
                      width: 50px;
                      text-align: center;
                      font-size: 12px;
                      font-weight: 500;
                      color: #64748b;
                      padding: 0;
                      user-select: none;
                    }
                  `}</style>

                  <div className="overflow-auto max-h-[400px] border rounded-lg">
                    <table className="excel-table">
                      <thead>
                        <tr>
                          <th className="excel-header row-number">#</th>
                          <th className="excel-header" style={{ minWidth: '120px' }}>📦 Código</th>
                          <th className="excel-header" style={{ minWidth: '300px' }}>📝 Descripción (Trabajo/Repuesto)</th>
                          <th className="excel-header" style={{ minWidth: '80px' }}>🔢 Cant.</th>
                          <th className="excel-header" style={{ minWidth: '100px' }}>💰 Precio</th>
                          <th className="excel-header" style={{ minWidth: '100px' }}>💵 Total</th>
                          <th className="excel-header" style={{ minWidth: '80px' }}>⚙️</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td colSpan={7} className="p-0">
                            <button
                              type="button"
                              className="w-full py-1 text-xs text-blue-600 hover:text-blue-900 hover:bg-blue-50 transition rounded"
                              onClick={() => agregarFilaEnPosicion(0)}
                              style={{ border: 'none', background: 'none', cursor: 'pointer' }}
                            >
                              + Agregar fila al inicio
                            </button>
                          </td>
                        </tr>
                        {items.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-16 bg-gray-50">
                              <div className="flex flex-col items-center gap-4">
                                <div className="text-6xl">📋</div>
                                <div>
                                  <p className="text-lg font-medium text-gray-700">No hay items en la orden</p>
                                  <p className="text-sm text-gray-500 mt-1">
                                    Haz clic en "Agregar Fila" para comenzar a agregar repuestos o trabajos
                                  </p>
                                </div>
                                <Button onClick={() => agregarFilaEnPosicion(items.length)} className="mt-2">
                                  <Plus className="h-4 w-4 mr-2" />
                                  Agregar Primera Fila
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          items.map((item, rowIndex) => (
                            <React.Fragment key={item.id}>
                              {rowIndex > 0 && (
                                <tr key={`add-${rowIndex}`}> 
                                  <td colSpan={7} className="p-0">
                                    <button
                                      type="button"
                                      className="w-full py-1 text-xs text-blue-600 hover:text-blue-900 hover:bg-blue-50 transition rounded"
                                      onClick={() => agregarFilaEnPosicion(rowIndex)}
                                      style={{ border: 'none', background: 'none', cursor: 'pointer' }}
                                    >
                                      + Agregar fila aquí
                                    </button>
                                  </td>
                                </tr>
                              )}
                              <tr key={`item-${item.id}`}>
                                <td className="excel-cell row-number">
                                  {rowIndex + 1}
                                </td>
                                
                                {/* Código */}
                                <td className={`excel-cell ${selectedCell?.row === rowIndex && selectedCell?.col === 0 ? 'selected' : ''} ${editingCell?.row === rowIndex && editingCell?.col === 0 ? 'editing' : ''}`}>
                                  <input
                                    ref={el => {
                                      if (!cellRefs.current[rowIndex]) cellRefs.current[rowIndex] = []
                                      cellRefs.current[rowIndex][0] = el
                                    }}
                                    type="text"
                                    value={item.codigo}
                                    className="excel-input font-mono"
                                    placeholder="Código repuesto..."
                                    onFocus={(e) => {
                                      setSelectedCell({row: rowIndex, col: 0})
                                      setCodigoActivoIdx(rowIndex)
                                      setCodigoBusqueda(item.codigo)
                                      const rect = e.target.getBoundingClientRect()
                                      setDropdownPos({
                                        top: rect.bottom + window.scrollY,
                                        left: rect.left + window.scrollX,
                                        width: rect.width
                                      })
                                    }}
                                    onBlur={() => {
                                      setTimeout(() => {
                                        setCodigoActivoIdx(null)
                                        if (editingCell?.row === rowIndex && editingCell?.col === 0) {
                                          setEditingCell(null)
                                        }
                                      }, 200)
                                    }}
                                    onChange={(e) => {
                                      const nuevoCodigo = e.target.value
                                      setCodigoBusqueda(nuevoCodigo)
                                      setItems(prev => prev.map(i => i.id === item.id ? { ...i, codigo: nuevoCodigo } : i))
                                    }}
                                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 0)}
                                  />
                                </td>

                                {/* Descripción */}
                                <td className={`excel-cell ${selectedCell?.row === rowIndex && selectedCell?.col === 1 ? 'selected' : ''} ${editingCell?.row === rowIndex && editingCell?.col === 1 ? 'editing' : ''}`}>
                                  <input
                                    ref={el => {
                                      if (!cellRefs.current[rowIndex]) cellRefs.current[rowIndex] = []
                                      cellRefs.current[rowIndex][1] = el
                                    }}
                                    type="text"
                                    value={item.descripcion}
                                    className="excel-input"
                                    placeholder="Descripción de la mano de obra o repuesto..."
                                    onFocus={() => setSelectedCell({row: rowIndex, col: 1})}
                                    onBlur={() => {
                                      if (editingCell?.row === rowIndex && editingCell?.col === 1) {
                                        setEditingCell(null)
                                      }
                                    }}
                                    onChange={(e) => {
                                      setItems(prev => prev.map(i => i.id === item.id ? { ...i, descripcion: e.target.value } : i))
                                    }}
                                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 1)}
                                  />
                                </td>

                                {/* Cantidad */}
                                <td className={`excel-cell ${selectedCell?.row === rowIndex && selectedCell?.col === 2 ? 'selected' : ''} ${editingCell?.row === rowIndex && editingCell?.col === 2 ? 'editing' : ''}`}>
                                  <input
                                    ref={el => {
                                      if (!cellRefs.current[rowIndex]) cellRefs.current[rowIndex] = []
                                      cellRefs.current[rowIndex][2] = el
                                    }}
                                    type="number"
                                    min="1"
                                    value={item.cantidad}
                                    className="excel-input text-center font-semibold"
                                    onFocus={() => setSelectedCell({row: rowIndex, col: 2})}
                                    onBlur={() => {
                                      if (editingCell?.row === rowIndex && editingCell?.col === 2) {
                                        setEditingCell(null)
                                      }
                                    }}
                                    onChange={(e) => {
                                      const cantidad = Math.max(1, parseInt(e.target.value) || 1)
                                      setItems(prev => prev.map(i => i.id === item.id ? { ...i, cantidad } : i))
                                    }}
                                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 2)}
                                  />
                                </td>

                                {/* Precio */}
                                <td className={`excel-cell ${selectedCell?.row === rowIndex && selectedCell?.col === 3 ? 'selected' : ''} ${editingCell?.row === rowIndex && editingCell?.col === 3 ? 'editing' : ''}`}>
                                  <input
                                    ref={el => {
                                      if (!cellRefs.current[rowIndex]) cellRefs.current[rowIndex] = []
                                      cellRefs.current[rowIndex][3] = el
                                    }}
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={item.precio}
                                    className="excel-input text-right font-mono"
                                    placeholder="0.00"
                                    onFocus={() => setSelectedCell({row: rowIndex, col: 3})}
                                    onBlur={() => {
                                      if (editingCell?.row === rowIndex && editingCell?.col === 3) {
                                        setEditingCell(null)
                                      }
                                    }}
                                    onChange={(e) => {
                                      const precio = Math.max(0, parseFloat(e.target.value) || 0)
                                      setItems(prev => prev.map(i => i.id === item.id ? { ...i, precio } : i))
                                    }}
                                    onKeyDown={(e) => handleKeyDown(e, rowIndex, 3)}
                                  />
                                </td>

                                {/* Total */}
                                <td className="excel-cell">
                                  <div className="excel-input text-right font-bold text-green-700 bg-green-50">
                                    ${(item.cantidad * item.precio).toFixed(2)}
                                  </div>
                                </td>

                                {/* Acciones */}
                                <td className="excel-cell">
                                  <div className="flex justify-center items-center h-full">
                                    <Button 
                                      variant="ghost" 
                                      size="sm" 
                                      onClick={() => eliminarItem(item.id)}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            </React.Fragment>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {items.length > 0 && (
                    <div className="bg-slate-50 border-t-2 border-slate-300 p-4">
                      <div className="flex justify-between items-center">
                        <div className="text-sm text-slate-600">
                          📊 {items.length} items • Subtotal: ${subtotal.toFixed(2)} • IVA (15%): ${ivaValor.toFixed(2)}
                        </div>
                        <div className="text-xl font-bold text-green-700">
                          💰 TOTAL: ${totalGeneral.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="shadow-sm border-slate-200">
              <CardHeader className="py-4 border-b border-slate-100">
                <CardTitle className="text-lg font-bold text-slate-800">Resumen</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal:</span>
                  <span className="font-medium">{new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">IVA (15%):</span>
                  <span className="font-medium">{new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(ivaValor)}</span>
                </div>
                <div className="pt-2 border-t flex justify-between items-center">
                  <span className="font-bold text-slate-800">TOTAL:</span>
                  <span className="text-xl font-bold text-slate-900">
                    {new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(totalGeneral)}
                  </span>
                </div>
                
                <Button 
                  className="w-full mt-4 bg-slate-900 hover:bg-slate-800 text-white h-12 rounded-lg font-bold flex items-center justify-center gap-2"
                  onClick={handleGuardarClick}
                  disabled={saving}
                >
                  <Save className="h-5 w-5" />
                  {saving ? "Guardando..." : "Guardar Orden"}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-2 border-amber-500/10 shadow-lg">
              <CardHeader className="bg-amber-50 py-3">
                <CardTitle className="text-amber-800 text-sm font-bold flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Trabajos Pendientes
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <textarea 
                  className="w-full h-24 p-3 rounded-lg border-2 border-slate-100 focus:border-amber-400 focus:ring-0 text-sm italic text-slate-600"
                  placeholder="Anotaciones para la próxima visita..."
                  value={trabajosPendientes}
                  onChange={(e) => setTrabajosPendientes(e.target.value)}
                ></textarea>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* PORTAL PARA EL DROPDOWN (IDÉNTICO A PROFORMAS) */}
      {typeof window !== 'undefined' && codigoActivoIdx !== null && codigoBusqueda.trim() !== "" && dropdownPos && (
        ReactDOM.createPortal(
          <div style={{
            position: 'absolute',
            top: dropdownPos.top,
            left: dropdownPos.left,
            minWidth: Math.max(dropdownPos.width, 220),
            maxWidth: 420,
            zIndex: 9999,
            background: '#fff',
            border: '1px solid #e0e0e0',
            borderRadius: '10px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
            maxHeight: '260px',
            overflowY: 'auto',
            marginTop: '4px',
            padding: '6px 0',
            fontSize: '15px',
            lineHeight: '1.35',
            letterSpacing: '0.01em',
          }}>
            {repuestosInventario.filter(r =>
              r.codigo.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
              r.descripcion.toLowerCase().includes(codigoBusqueda.toLowerCase())
            ).slice(0, 8).map(r => (
              <div
                key={r.id}
                style={{
                  padding: '10px 18px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #f6f6f6',
                  fontSize: '15px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  transition: 'background 0.15s',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                }}
                onMouseDown={() => {
                  setItems(prev => prev.map(i => i.id === items[codigoActivoIdx].id ? {
                    ...i,
                    codigo: r.codigo,
                    descripcion: r.descripcion,
                    precio: r.precio,
                    repuesto_id: r.id
                  } : i));
                  setCodigoActivoIdx(null);
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#e6f0ff'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <span className="font-mono text-sm text-blue-700" style={{ minWidth: 80, fontWeight: 500 }}>{r.codigo}</span>
                <span className="text-sm text-gray-800" style={{ flex: 1 }}>{r.descripcion}</span>
                <span className="text-xs font-bold text-emerald-600">${r.precio}</span>
              </div>
            ))}
            {repuestosInventario.filter(r =>
              r.codigo.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
              r.descripcion.toLowerCase().includes(codigoBusqueda.toLowerCase())
            ).length === 0 && (
              <div style={{ padding: '12px 20px', color: '#999', fontSize: '15px', textAlign: 'center' }}>Sin coincidencias</div>
            )}
          </div>,
          document.body
        )
      )}

      {/* MODAL NUEVO CLIENTE (SIMPLIFICADO ESTILO PROFORMA) */}
      {showNuevoClienteModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl mx-auto relative overflow-hidden">
            <div className="bg-white border-b px-8 py-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Nuevo Cliente y Vehículo</h2>
                <p className="text-slate-500 text-sm">Ingrese los datos para el registro rápido</p>
              </div>
              <button 
                className="text-slate-400 hover:text-slate-600 transition-all" 
                onClick={() => setShowNuevoClienteModal(false)}
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="p-8 max-h-[70vh] overflow-y-auto">
              {errorNuevoCliente && (
                <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
                  <AlertCircle className="h-4 w-4" />
                  <p className="text-sm font-medium">{errorNuevoCliente}</p>
                </div>
              )}

              <div className="space-y-8">
                <div className="space-y-4">
                  <h3 className="text-slate-800 font-bold text-sm uppercase tracking-tight border-b pb-2">1. Datos del Cliente</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-600">NOMBRE O RAZÓN SOCIAL *</Label>
                      <Input 
                        value={nuevoCliente.nombre} 
                        onChange={e => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                        className="h-10"
                        placeholder="Nombre completo del cliente"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-600">RUC / CÉDULA *</Label>
                      <Input 
                        value={nuevoCliente.ruc} 
                        onChange={e => setNuevoCliente({ ...nuevoCliente, ruc: e.target.value })}
                        className="h-10"
                        placeholder="Ej: 1712345678001"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-600">TELÉFONO *</Label>
                      <Input 
                        value={nuevoCliente.telefono} 
                        onChange={e => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                        className="h-10"
                        placeholder="Ej: 0991234567"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-600">EMAIL *</Label>
                      <Input 
                        value={nuevoCliente.email} 
                        onChange={e => setNuevoCliente({ ...nuevoCliente, email: e.target.value })}
                        className="h-10"
                        placeholder="Ej: cliente@correo.com"
                      />
                    </div>
                    <div className="md:col-span-2 space-y-1">
                      <Label className="text-xs font-bold text-slate-600">DIRECCIÓN *</Label>
                      <Input 
                        value={nuevoCliente.direccion} 
                        onChange={e => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                        className="h-10"
                        placeholder="Calle principal, número y sector"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b pb-2">
                    <h3 className="text-slate-800 font-bold text-sm uppercase tracking-tight">2. Datos del Vehículo</h3>
                    <div className="flex items-center gap-2">
                      <input 
                        type="checkbox" 
                        id="chk-v" 
                        checked={habilitarVehiculoModal}
                        onChange={(e) => setHabilitarVehiculoModal(e.target.checked)}
                        className="h-4 w-4 rounded"
                      />
                      <Label htmlFor="chk-v" className="text-xs font-medium cursor-pointer">Registrar vehículo también</Label>
                    </div>
                  </div>

                  {habilitarVehiculoModal && (
                    <div className="grid md:grid-cols-3 gap-4 animate-in fade-in duration-300">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-600">PLACA *</Label>
                        <Input 
                          value={nuevoVehiculo.placa} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, placa: e.target.value.toUpperCase() })}
                          className="h-10 font-mono"
                          maxLength={8}
                          placeholder="Ej: ABC-1234"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-600">MARCA *</Label>
                        <Input 
                          value={nuevoVehiculo.marca} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, marca: e.target.value })}
                          className="h-10"
                          placeholder="Ej: Toyota"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-600">MODELO *</Label>
                        <Input 
                          value={nuevoVehiculo.modelo} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, modelo: e.target.value })}
                          className="h-10"
                          placeholder="Ej: Hilux"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-600">AÑO *</Label>
                        <Input 
                          type="number"
                          value={nuevoVehiculo.anio} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, anio: e.target.value })}
                          className="h-10"
                          placeholder="Ej: 2024"
                        />
                      </div>
                      <div className="md:col-span-2 space-y-1">
                        <Label className="text-xs font-bold text-slate-600">COLOR</Label>
                        <Input 
                          value={nuevoVehiculo.color} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, color: e.target.value })}
                          className="h-10"
                          placeholder="Ej: Blanco"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 bg-slate-50 border-t flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setShowNuevoClienteModal(false)} className="h-10 font-medium">
                Cancelar
              </Button>
              <Button 
                className="h-10 px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg"
                disabled={loadingNuevoCliente}
                onClick={async () => {
                  setLoadingNuevoCliente(true)
                  setErrorNuevoCliente("")
                  try {
                    if (!nuevoCliente.nombre || !nuevoCliente.ruc) throw new Error("Nombre y RUC son obligatorios")
                    const resCli = await apiClientes.create(nuevoCliente)
                    const cliId = resCli.id
                    let vehId = ""
                    if (habilitarVehiculoModal) {
                      if (!nuevoVehiculo.placa || !nuevoVehiculo.marca) throw new Error("Placa y Marca son obligatorias")
                      const resVeh = await apiVehiculos.create({ ...nuevoVehiculo, cliente_id: cliId })
                      vehId = String(resVeh.id)
                    }
                    const [resClientes, resVehiculos] = await Promise.all([apiClientes.list(), apiVehiculos.list()])
                    setClientes(resClientes)
                    setVehiculos(resVehiculos)
                    setClienteId(String(cliId))
                    if (vehId) setVehiculoId(vehId)
                    setShowNuevoClienteModal(false)
                  } catch (err: any) {
                    setErrorNuevoCliente(err.message || "Error al procesar el registro")
                  } finally {
                    setLoadingNuevoCliente(false)
                  }
                }}
              >
                {loadingNuevoCliente ? "Guardando..." : "Guardar y Seleccionar"}
              </Button>
            </div>
          </div>
        </div>
      )}
    
      <AlertDialog open={showVersionDialog} onOpenChange={setShowVersionDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-[#1246a4]">
              <HistoryIcon className="h-6 w-6" /> Opciones de Guardado
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 pt-2">
              Esta orden ha estado en reparación por varios días. ¿Qué desea hacer con los cambios actuales?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid grid-cols-1 gap-4 py-4">
            <Button 
              variant="outline" 
              className="h-auto py-4 flex flex-col items-start gap-1 border-2 hover:border-[#1246a4] hover:bg-blue-50 transition-all"
              onClick={() => guardarOrden(false)}
            >
              <div className="flex items-center gap-2 font-bold text-[#1246a4]">
                <Save className="h-4 w-4" /> Seguir editando la misma versión {version > 1 ? `(v${version - 1})` : '(Original)'}
              </div>
              <span className="text-xs text-slate-400">Actualiza los datos de la orden actual sin crear histórico.</span>
            </Button>
            
            <Button 
              className="h-auto py-4 flex flex-col items-start gap-1 bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md"
              onClick={() => guardarOrden(true)}
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle className="h-4 w-4" /> Crear una Nueva Versión (v{version})
              </div>
              <span className="text-xs text-emerald-100">Cierra la versión actual y crea una nueva con los cambios actuales.</span>
            </Button>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
\n</div>
  )
}
