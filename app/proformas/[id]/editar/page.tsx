"use client"
import React from "react"

import { useEffect, useState, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Plus, Save, Trash2, Search, Calculator, FileText, X, Edit } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { apiProformas, apiClientes, apiVehiculos, apiProformaItems, apiRepuestos } from "@/lib/api"
import { useToast } from "@/components/ui/use-toast"

interface ProformaItem {
  id: number
  repuestoId: number
  codigo: string
  descripcion: string
  cantidad: number
  precioUnitario: number
  precioTotal: number
  stock: number
  categoria: string
}

interface ProformaData {
  numeroProforma: string
  fecha: string
  clienteId: string
  vehiculoId: string
  km: string
  descripcion: string
  items: ProformaItem[]
  notaAviso: string
  aviso: string
}

export default function EditarProformaPage() {
  // Ref para el input activo y estado para la posición del dropdown
  const inputCodigoRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [codigoActivoIdx, setCodigoActivoIdx] = useState<number | null>(null);
  const [codigoBusqueda, setCodigoBusqueda] = useState("");
  const [dropdownPos, setDropdownPos] = useState<{top: number, left: number, width: number} | null>(null);
  const router = useRouter()
  const params = useParams()
  const [formData, setFormData] = useState<any>(null)
  const [clientes, setClientes] = useState<any[]>([])
  const [vehiculos, setVehiculos] = useState<any[]>([])
  const [items, setItems] = useState<any[]>([])
  const [repuestos, setRepuestos] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [vehiculosFiltrados, setVehiculosFiltrados] = useState<any[]>([])

  // Estados para la funcionalidad Excel-like
  const [selectedCell, setSelectedCell] = useState<{row: number, col: number} | null>(null)
  const [editingCell, setEditingCell] = useState<{row: number, col: number} | null>(null)
  const cellRefs = useRef<(HTMLInputElement | null)[][]>([])
  const { toast } = useToast()
  // Estados para controlar el checkbox y habilitación del combo de vehículo
  const [habilitarVehiculoModal, setHabilitarVehiculoModal] = useState(true);
  const [vehiculoComboHabilitado, setVehiculoComboHabilitado] = useState(false);
  // Estado para el número de proforma original (sin versión)
  const [numeroProformaOriginal, setNumeroProformaOriginal] = useState("");
  
  // Actualizar el estado del combo de vehículo cada vez que cambie el cliente o vehículos filtrados
  useEffect(() => {
    if (formData?.clienteId && vehiculosFiltrados.length > 0) {
      setVehiculoComboHabilitado(true);
    } else {
      setVehiculoComboHabilitado(false);
    }
  }, [formData?.clienteId, vehiculosFiltrados]);
  // Estado para saber si el cliente cambió (para regenerar el número)
  const [clienteIdOriginal, setClienteIdOriginal] = useState<string>("");
  const [clienteCambio, setClienteCambio] = useState(false);
  // Generar número de proforma dinámico SOLO cuando cambie el cliente
  useEffect(() => {
    const generarNumeroProforma = async () => {
      // Si no hay cliente seleccionado o no se han cargado los clientes, no hacer nada
      if (!formData?.clienteId || !clientes || clientes.length === 0) {
        return;
      }      // Si el cliente no ha cambiado, no regenerar el número
      if (!clienteCambio && clienteIdOriginal && formData.clienteId === clienteIdOriginal) {
        return;
      }

      try {
        // 🎯 FORMATO CON AÑO: PRO-AAAA-###
        // Cuando cambia el cliente, generar el SIGUIENTE número disponible del año actual
        
        console.log('🔄 CAMBIO DE CLIENTE DETECTADO - Generando nuevo número PRO-AAAA-###');
        
        // Obtener el año actual
        const anioActual = new Date().getFullYear();
        
        // Obtener todas las proformas
        const todasProformas = await apiProformas.list();
        
        // Filtrar proformas del año actual
        const proformasDelAnio = todasProformas.filter((p: any) => {
          const numero = p.numero || p.numeroProforma || "";
          return numero.startsWith(`PRO-${anioActual}-`);
        });
        
        if (proformasDelAnio.length === 0) {
          const numeroNuevo = `PRO-${anioActual}-001`;
          setNumeroProformaOriginal(numeroNuevo);
          setFormData((prev: any) => ({
            ...prev,
            numeroProforma: numeroNuevo
          }));
          console.log("✅ Primera proforma del año generada:", numeroNuevo);
          return;
        }

        // Extraer todos los números consecutivos del año (sin versiones -V)
        const numeros = proformasDelAnio
          .map((p: any) => {
            const numeroCompleto = p.numero || p.numeroProforma || "";
            // Extraer solo el número base (sin versión -V)
            const match = numeroCompleto.match(/PRO-\d{4}-(\d+)(-V\d+)?$/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n: number) => n > 0);

        const maxNumero = numeros.length > 0 ? Math.max(...numeros) : 0;
        const siguiente = maxNumero + 1;
        
        const numeroNuevo = `PRO-${anioActual}-${siguiente.toString().padStart(3, "0")}`;
        setNumeroProformaOriginal(numeroNuevo);
        
        // Generar número nuevo SIN VERSIÓN porque es un cliente diferente
        setFormData((prev: any) => ({
          ...prev,
          numeroProforma: numeroNuevo
        }));
        
        console.log("✅ Número de proforma NUEVO generado por cambio de cliente:", numeroNuevo);
        console.log("   - Cliente cambió, se crea proforma nueva en lugar de versión");
        console.log("   - Año:", anioActual);
        console.log("   - Consecutivo:", siguiente);
        console.log("   - Flag clienteCambio se mantiene en TRUE hasta guardar");
        // NO resetear el flag aquí - se reseteará después de guardar exitosamente
      } catch (error) {
        console.error("❌ Error al generar número de proforma:", error);
      }
    };

    generarNumeroProforma();
  }, [clienteCambio, formData?.clienteId, clientes]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const id = Array.isArray(params.id) ? params.id[0] : params.id
        if (!id) {
          setError("ID de proforma no válido")
          setLoading(false)
          return
        }        const proforma = await apiProformas.get(id)
          // Obtener la fecha actual LOCAL sin desfases de timezone
        const hoy = new Date()
        // Crear fecha explícita a las 12:00 del día local
        const fechaLocal = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0)
        const fechaActual = `${fechaLocal.getFullYear()}-${String(fechaLocal.getMonth() + 1).padStart(2, '0')}-${String(fechaLocal.getDate()).padStart(2, '0')}`
        
        // Extraer el número base sin versión y guardar el cliente original
        const numeroCompleto = proforma.numeroProforma ?? proforma.numero ?? ""
        const numeroBase = numeroCompleto.includes('-V') 
          ? numeroCompleto.split('-V')[0] 
          : numeroCompleto
        setNumeroProformaOriginal(numeroBase)
        
        const clienteOriginal = proforma.clienteId?.toString() ?? proforma.cliente_id?.toString() ?? ""
        setClienteIdOriginal(clienteOriginal)
          setFormData({
          numeroProforma: numeroCompleto,
          fecha: fechaActual, // Usar fecha actual del sistema
          clienteId: clienteOriginal,
          vehiculoId: proforma.vehiculoId?.toString() ?? proforma.vehiculo_id?.toString() ?? "",
          km: proforma.km ?? proforma.kilometraje ?? "",
          descripcion: proforma.descripcion ?? "",
          notaAviso: proforma.notaAviso ?? proforma.nota_aviso ?? "",
          aviso: proforma.aviso ?? "",
          regional: proforma.regional ?? "",
          items: [], // items se maneja por separado
        })
        setClientes(await apiClientes.list())
          setVehiculos(await apiVehiculos.list())
          const resRepuestos = await apiRepuestos.list();
          setRepuestos(Array.isArray(resRepuestos) ? resRepuestos.map((r: any) => ({
            ...r,
            stock: Number(r.stock) - Number(r.stock_reservado || 0)
          })) : [])
        // Cargar items y mapear campos del backend al frontend
        const itemsApi = await apiProformaItems.list(id)
        setItems(
          itemsApi.map((item: any) => ({
            id: item.id,
            repuestoId: item.repuesto_id,
            codigo: item.codigo,
            descripcion: item.descripcion,
            cantidad: Number(item.cantidad),
            precioUnitario: Number(item.precio_unitario),
            precioTotal: Number(item.cantidad) * Number(item.precio_unitario),
            stock: item.stock ?? 0,
            categoria: item.categoria ?? "",
          }))
        )
      } catch (e: any) {
        setError("No se pudo cargar la proforma")
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [params.id])

  // Estados del formulario - inicializar con datos existentes
  const [clienteSeleccionado, setClienteSeleccionado] = useState<any>(null)
  const [vehiculoSeleccionado, setVehiculoSeleccionado] = useState<any>(null)

  // Estados para agregar items
  const [busquedaRepuesto, setBusquedaRepuesto] = useState("")
  const [repuestoSeleccionado, setRepuestoSeleccionado] = useState<any>(null)
  const [cantidad, setCantidad] = useState<number>(1)
  const [repuestosFiltrados, setRepuestosFiltrados] = useState<any[]>([])
  const [mostrarLista, setMostrarLista] = useState(false)
  const [showNuevoClienteModal, setShowNuevoClienteModal] = useState(false)

  // Cargar datos iniciales y sincronizar vehículos al cambiar cliente
  useEffect(() => {
    // Cargar cliente seleccionado
    const cliente = clientes.find((c) => c.id.toString() === formData?.clienteId)
    setClienteSeleccionado(cliente)

    // Filtrar vehículos por cliente (ambos campos)
    if (formData?.clienteId) {
      const clienteId = Number(formData.clienteId)
      const filtrados = vehiculos.filter(
        (v) => v.clienteId?.toString() === clienteId.toString() || v.cliente_id?.toString() === clienteId.toString()
      )
      setVehiculosFiltrados(filtrados)

      // Buscar el vehículo seleccionado en toda la lista de vehículos
      const vehiculo = vehiculos.find(
        (v) => v.id?.toString() === formData.vehiculoId || v.vehiculoId?.toString() === formData.vehiculoId || v.vehiculo_id?.toString() === formData.vehiculoId
      )
      setVehiculoSeleccionado(vehiculo || null)
      // Si el vehículo no pertenece al nuevo cliente, límpialo
      if (
        vehiculo &&
        !(
          vehiculo.clienteId?.toString() === clienteId.toString() ||
          vehiculo.cliente_id?.toString() === clienteId.toString()
        )
      ) {
        setVehiculoSeleccionado(null)
        setFormData((prev: typeof formData) => ({ ...prev, vehiculoId: "" }))
      }
    } else {
      setVehiculosFiltrados([])
      setVehiculoSeleccionado(null)
      setFormData((prev: typeof formData) => ({ ...prev, vehiculoId: "" }))
    }
  }, [formData?.clienteId, formData?.vehiculoId, clientes, vehiculos])

  // Calcular totales y unidades a partir de items
  const subtotal = items.reduce(
    (sum: number, item: any) => sum + Number(item.precioUnitario ?? item.precio_unitario ?? 0) * Number(item.cantidad ?? 0),
    0,
  )
  const iva = subtotal * 0.15
  const total = subtotal + iva
  const unidades = items.reduce((sum: number, item: any) => sum + Number(item.cantidad ?? 0), 0)
  // Manejar cambio de cliente
  const handleClienteChange = (value: string) => {
    const cliente = clientes.find((c) => c.id.toString() === value)
    setClienteSeleccionado(cliente)
    setFormData((prev: typeof formData) => ({ ...prev, clienteId: value, vehiculoId: "" }))
    setVehiculoSeleccionado(null)
    // Filtrar vehículos por cliente
    const clienteId = Number.parseInt(value)
    const filtrados = vehiculos.filter((v) => v.clienteId === clienteId || v.cliente_id === clienteId)
    setVehiculosFiltrados(filtrados)
    
    // Marcar que el cliente cambió para regenerar el número
    if (clienteIdOriginal && value !== clienteIdOriginal) {
      setClienteCambio(true)
      console.log('🔄 Cliente cambió, se regenerará el número de proforma')
    }
  }

  // Manejar cambio de vehículo
  const handleVehiculoChange = (value: string) => {
    // Buscar en ambos posibles campos de id
    const vehiculo = vehiculosFiltrados.find((v) => v.id?.toString() === value || v.vehiculoId?.toString() === value || v.vehiculo_id?.toString() === value)
    setVehiculoSeleccionado(vehiculo)
    setFormData((prev: typeof formData) => ({ ...prev, vehiculoId: value }))
  }

  // Filtrar repuestos por búsqueda
  useEffect(() => {
    if (busquedaRepuesto.trim() === "") {
      setRepuestosFiltrados([])
      setMostrarLista(false)
    } else {
      const filtrados = repuestos.filter(
        (repuesto) =>
          (repuesto.codigo || "").toLowerCase().includes(busquedaRepuesto.toLowerCase()) ||
          (repuesto.descripcion || "").toLowerCase().includes(busquedaRepuesto.toLowerCase()) ||
          (repuesto.categoria || "").toLowerCase().includes(busquedaRepuesto.toLowerCase()) ||
          (repuesto.Cod_Clientes || "").toLowerCase().includes(busquedaRepuesto.toLowerCase()),
      )
      setRepuestosFiltrados(filtrados)
      setMostrarLista(true)
    }
  }, [busquedaRepuesto])

  // Seleccionar repuesto
  const seleccionarRepuesto = (repuesto: any) => {
    setRepuestoSeleccionado(repuesto)
    setBusquedaRepuesto(`${repuesto.codigo} - ${repuesto.descripcion}`)
    setMostrarLista(false)
  }

  // Limpiar selección de repuesto
  const limpiarSeleccion = () => {
    setRepuestoSeleccionado(null)
    setBusquedaRepuesto("")
    setCantidad(1)
    setMostrarLista(false)
  }

  // Agregar item a la proforma
  const agregarItem = () => {
    if (!repuestoSeleccionado || cantidad <= 0) {
      return
    }

    // Verificar stock disponible
    if (cantidad > repuestoSeleccionado.stock) {
      alert(`No hay suficiente stock. Stock disponible: ${repuestoSeleccionado.stock}`)
      return
    }

    // Verificar si el repuesto ya está en la lista
    const existeItem = items.find((item) => item.repuestoId === repuestoSeleccionado.id)
    if (existeItem) {
      // Verificar que la nueva cantidad total no exceda el stock
      const nuevaCantidadTotal = existeItem.cantidad + cantidad
      if (nuevaCantidadTotal > repuestoSeleccionado.stock) {
        alert(
          `No hay suficiente stock. Ya tienes ${existeItem.cantidad} en la proforma. Stock disponible: ${repuestoSeleccionado.stock}`,
        )
        return
      }

      // Actualizar cantidad del item existente
      const itemsActualizados = items.map((item) =>
        item.repuestoId === repuestoSeleccionado.id
          ? {
              ...item,
              cantidad: nuevaCantidadTotal,
              precioTotal: nuevaCantidadTotal * item.precioUnitario,
            }
          : item,
      )
      setItems(itemsActualizados)
    } else {
      // Agregar nuevo item
      const precioTotal = repuestoSeleccionado.precio * cantidad

      const nuevoItem: ProformaItem = {
        id: Date.now(),
        repuestoId: repuestoSeleccionado.id,
        codigo: repuestoSeleccionado.codigo,
        descripcion: repuestoSeleccionado.descripcion,
        cantidad,
        precioUnitario: repuestoSeleccionado.precio,
        precioTotal,
        stock: repuestoSeleccionado.stock,
        categoria: repuestoSeleccionado.categoria,
      }

      setItems((prev) => [...prev, nuevoItem])
    }

    // Limpiar selección
    limpiarSeleccion()
  }

  // Eliminar item de la proforma
  const eliminarItem = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  // Actualizar cantidad de un item
  const actualizarCantidad = (id: number, nuevaCantidad: number) => {
    if (nuevaCantidad <= 0) {
      eliminarItem(id)
      return
    }

    const item = items.find((i) => i.id === id)
    if (item && nuevaCantidad > item.stock) {
      alert(`No hay suficiente stock. Stock disponible: ${item.stock}`)
      return
    }

    const itemsActualizados = items.map((item) =>
      item.id === id
        ? {
            ...item,
            cantidad: nuevaCantidad,
            precioTotal: nuevaCantidad * item.precioUnitario,
          }
        : item,
    )
    setItems(itemsActualizados)
  }

  // Funciones para navegación tipo Excel
  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, colIndex: number) => {
    // Solo interceptar teclas de navegación específicas, NO las de escritura
    switch (e.key) {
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
          // Agregar nueva fila si estamos en la última
          agregarNuevaFila()
        }
        break
      case 'Tab':
        e.preventDefault()
        if (e.shiftKey) {
          // Tab hacia atrás
          if (colIndex > 0) {
            setSelectedCell({row: rowIndex, col: colIndex - 1})
            focusCell(rowIndex, colIndex - 1)
          } else if (rowIndex > 0) {
            setSelectedCell({row: rowIndex - 1, col: 3})
            focusCell(rowIndex - 1, 3)
          }
        } else {
          // Tab hacia adelante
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
      // Eliminar los casos que interferían con la escritura normal:
      // - ArrowLeft/ArrowRight (permitir mover cursor dentro del texto)
      // - Enter (permitir saltos de línea si es necesario) 
      // - Delete/Backspace (permitir borrado normal de caracteres)
      // - Cualquier otra tecla (permitir escritura normal)
    }
  }

  const focusCell = (row: number, col: number) => {
    setTimeout(() => {
      if (cellRefs.current[row] && cellRefs.current[row][col]) {
        cellRefs.current[row][col]?.focus()
      }
    }, 0)
  }

  const clearItemField = (rowIndex: number, field: string) => {
    setItems(prev => prev.map((item, idx) => {
      if (idx === rowIndex) {
        return { ...item, [field]: field === 'cantidad' ? 1 : (field === 'precioUnitario' ? 0 : '') }
      }
      return item
    }))
  }

  const agregarNuevaFila = () => {
    const nuevaFila = {
      id: Date.now(),
      repuestoId: null,
      codigo: '',
      descripcion: '',
      cantidad: 1,
      precioUnitario: 0,
      categoria: 'Manual',
      stock: 0,
    }
    setItems(prev => [...prev, nuevaFila])
    setTimeout(() => {
      setSelectedCell({row: items.length, col: 0})
      focusCell(items.length, 0)
    }, 0)
  }

  const agregarFilaEnPosicion = (pos: number) => {
    const nuevaFila = {
      id: Date.now(),
      repuestoId: null,
      codigo: '',
      descripcion: '',
      cantidad: 1,
      precioUnitario: 0,
      precioTotal: 0,
      stock: 0,
      categoria: '',
    };
    setItems(prev => [
      ...prev.slice(0, pos),
      nuevaFila,
      ...prev.slice(pos)
    ]);
    setTimeout(() => {
      setSelectedCell({ row: pos, col: 0 });
      focusCell(pos, 0);
    }, 0);
  };

  // Inicializar refs para las celdas
  useEffect(() => {
    cellRefs.current = items.map(() => Array(4).fill(null))
  }, [items.length])

  // Validar formulario
  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}

    if (!formData.numeroProforma.trim()) {
      nuevosErrores.numeroProforma = "El número de proforma es requerido"
    }
    if (!formData.clienteId) {
      nuevosErrores.clienteId = "Debe seleccionar un cliente"
    }
    if (!formData.vehiculoId) {
      nuevosErrores.vehiculoId = "Debe seleccionar un vehículo"
    }
    if (!formData.descripcion.trim()) {
      nuevosErrores.descripcion = "La descripción es requerida"
    }
    // Permitir guardar sin items - se elimina la validación de items obligatorios

    setErrors(nuevosErrores)
    
    // Si hay errores, mostrar modal
    if (Object.keys(nuevosErrores).length > 0) {
      const listaErrores = Object.values(nuevosErrores)
      setErrorList(listaErrores)
      setShowErrorModal(true)
      return false
    }
    
    return true
  }  // Guardar cambios - AHORA CREA UNA NUEVA VERSIÓN EN LUGAR DE ACTUALIZAR
  const guardarCambios = async () => {
    if (!validarFormulario()) {
      return
    }

    // Mostrar modal de cargando
    setShowLoadingModal(true)
    setLoading(true)
    
    try {
      const id = Array.isArray(params.id) ? params.id[0] : params.id
      if (!id) throw new Error("ID de proforma no válido")
      
      // SOLUCIÓN FECHA: Compensar timezone del backend sumando 1 día
      const hoy = new Date()
      const fechaCompensada = new Date(hoy)
      fechaCompensada.setDate(fechaCompensada.getDate() + 1)
      const fechaHoy = `${fechaCompensada.getFullYear()}-${String(fechaCompensada.getMonth() + 1).padStart(2, '0')}-${String(fechaCompensada.getDate()).padStart(2, '0')}`
      
      console.log('🗓️ DEBUG FECHA COMPENSADA:')
      console.log('  - Fecha actual (hoy):', hoy.toLocaleDateString('es-EC'))
      console.log('  - Fecha compensada (+1 día):', fechaCompensada.toLocaleDateString('es-EC'))
      console.log('  - Formato enviado al backend:', fechaHoy)
      console.log('  - Esperamos que el backend guarde:', hoy.toLocaleDateString('es-EC'))
        // 🎯 LÓGICA CORREGIDA: Detectar si cambió el cliente
      let nuevoNumero: string
      
      if (clienteCambio) {
        // ✅ CASO 1: Cliente cambió -> Usar número NUEVO sin versión
        nuevoNumero = formData.numeroProforma // Ya viene sin versión del useEffect
        console.log('🔄 CAMBIO DE CLIENTE DETECTADO:')
        console.log('  - Cliente original:', clienteIdOriginal)
        console.log('  - Nuevo cliente:', formData.clienteId)
        console.log('  - Número NUEVO sin versión:', nuevoNumero)
      } else {
        // ✅ CASO 2: Mismo cliente -> Crear versión consecutiva
        const numeroActual = formData.numeroProforma
        const numeroBase = numeroActual.includes('-V') 
          ? numeroActual.split('-V')[0] 
          : numeroActual
        
        console.log('📝 EDICIÓN MISMO CLIENTE:')
        console.log('  - Número actual:', numeroActual)
        console.log('  - Número base extraído:', numeroBase)
        
        // Buscar todas las versiones existentes de esta proforma base
        const todasProformas = await apiProformas.list()
        const versionesExistentes = todasProformas.filter((p: any) => {
          const numero = p.numero || p.numeroProforma || ""
          const base = numero.includes('-V') ? numero.split('-V')[0] : numero
          return base === numeroBase
        })
        
        console.log('  - Versiones encontradas:', versionesExistentes.length)
        console.log('  - Números existentes:', versionesExistentes.map((p: any) => p.numero || p.numeroProforma))
        
        // Encontrar el máximo número de versión existente
        let maxVersion = 0
        versionesExistentes.forEach((p: any) => {
          const numero = p.numero || p.numeroProforma || ""
          const match = numero.match(/-V(\d+)$/)
          if (match) {
            const version = parseInt(match[1], 10)
            if (version > maxVersion) {
              maxVersion = version
            }
          }
        })
        
        // La siguiente versión es maxVersion + 1
        const siguienteVersion = maxVersion + 1
        nuevoNumero = `${numeroBase}-V${siguienteVersion}`
        
        console.log('  - Versión máxima encontrada: V' + maxVersion)
        console.log('  - Nueva versión a crear: V' + siguienteVersion)
        console.log('  - Nuevo número completo:', nuevoNumero)
      }
        // Preparar datos para enviar al backend
      const datosAEnviar = {
        numero: nuevoNumero,
        fecha: fechaHoy, // Fecha de hoy
        cliente_id: formData.clienteId,
        vehiculo_id: formData.vehiculoId,
        entidad_id: '1', // ID de la entidad (requerido por la base de datos)
        kilometraje: formData.km,
        descripcion: formData.descripcion,
        subtotal: subtotal.toFixed(2),
        iva: iva.toFixed(2),
        total: total.toFixed(2),
        nota_aviso: formData.notaAviso,
        aviso: formData.aviso,
        regional: formData.regional || null,
        estado: 'pendiente',
      }
      // 1. CREAR una nueva proforma (NO actualizar la existente)
      const nuevaProforma = await apiProformas.create(datosAEnviar)
      
      console.log('✅ Proforma creada:')
      console.log('  - ID:', nuevaProforma.id)
      console.log('  - Número:', nuevaProforma.numero || nuevaProforma.numeroProforma)
      console.log('  - Fecha guardada:', nuevaProforma.fecha)
      console.log('  - Fecha esperada:', fechaHoy)
      
      // 2. Crear todos los items para la nueva proforma
      const nuevaProformaId = nuevaProforma.id
      
      for (const item of items) {
        // Solo guardar items que tengan al menos descripción o cantidad > 0
        if (item.descripcion?.trim() || item.cantidad > 0) {
          await apiProformaItems.create({
            proforma_id: nuevaProformaId,
            repuesto_id: item.repuestoId || null,
            cantidad: item.cantidad || 0,
            precio_unitario: item.precioUnitario || 0,
            codigo: item.codigo || '',
            descripcion: item.descripcion || '',
          })
        }
      }
        // 3. ACTUALIZAR KILOMETRAJE DEL VEHÍCULO ASOCIADO
      if (formData.vehiculoId && formData.km !== undefined && formData.km !== null && formData.km !== "") {
        try {
          // Forzar a string para el id y el kilometraje
          const vehiculoIdStr = String(formData.vehiculoId);
          const kmStr = String(formData.km);
          if (vehiculoIdStr && kmStr && !isNaN(Number(kmStr))) {
            await apiVehiculos.update(vehiculoIdStr, { kilometraje: kmStr });
          }
        } catch (vehiculoError) {
          toast({
            title: "Advertencia: Kilometraje no actualizado en vehículo",
            description: "La proforma fue guardada, pero no se pudo actualizar el kilometraje del vehículo.",
            variant: "destructive"
          })
        }
      }
      // Ocultar modal de cargando y mostrar modal de éxito
      setShowLoadingModal(false)
      setShowSuccessModal(true)
      
      // Guardar el ID de la nueva proforma para redireccionar
      setNuevaProformaId(nuevaProformaId)
      
      // ✅ Resetear flag de cambio de cliente DESPUÉS de guardar exitosamente
      if (clienteCambio) {
        console.log('✅ Proforma nueva creada exitosamente - Reseteando flag clienteCambio')
        setClienteCambio(false)
      }
      
    } catch (error: any) {
      console.error("Error al crear nueva versión de la proforma:", error)
      setShowLoadingModal(false)
      
      // Mostrar el error real del servidor
      const errorMessage = error?.message || "Error desconocido";
      setError(`No se pudo crear la nueva versión: ${errorMessage}`);
      
      // Mostrar toast con el error
      toast({
        title: "Error al crear versión",
        description: errorMessage.substring(0, 200),
        variant: "destructive"
      });
    } finally {
      setLoading(false)
    }
  }
  
  // Función para manejar el cierre del modal de éxito
  const handleSuccessModalClose = () => {
    setShowSuccessModal(false)
    // Redireccionar a la nueva proforma creada
    if (nuevaProformaId) {
      router.push(`/proformas/${nuevaProformaId}`)
    } else {
      router.push('/proformas')
    }
  }
  // Estados para modal de nuevo cliente/vehículo (ya declarados arriba)
  // const [showNuevoClienteModal, setShowNuevoClienteModal] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' })
  const [nuevoVehiculo, setNuevoVehiculo] = useState({ marca: '', modelo: '', anio: '', placa: '', color: '' })
    const [loadingNuevoCliente, setLoadingNuevoCliente] = useState(false)
  const [errorNuevoCliente, setErrorNuevoCliente] = useState("")
  // Estados para modales de guardado
  const [showLoadingModal, setShowLoadingModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorList, setErrorList] = useState<string[]>([])
  const [nuevaProformaId, setNuevaProformaId] = useState<number | null>(null)

  return (
    <div className="min-h-screen bg-slate-50">      {/* Header Sticky Suavizado */}
      <div className="sticky top-0 z-40 bg-white border-b-2 border-slate-200 shadow-sm">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/proformas/${params.id}`}>
                <Button 
                  variant="outline" 
                  size="lg"
                  className="h-12 px-6 border border-slate-300 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-5 w-5 mr-2" />
                  <span className="text-base font-semibold">Volver</span>
                </Button>
              </Link>
              <div className="border-l-2 border-slate-300 pl-4">
                <h1 className="text-2xl font-bold text-slate-700 flex items-center gap-2">
                  <Edit className="h-6 w-6 text-slate-600" />
                  Editar Proforma {formData?.numeroProforma}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Modifica los datos y crea una nueva versión del documento
                </p>
              </div>
            </div>
            <Badge 
              variant="outline" 
              className="h-12 px-6 text-base border border-slate-300 bg-slate-50"
            >
              <FileText className="h-5 w-5 mr-2" />
              {formData?.numeroProforma}
            </Badge>
          </div>
        </div>
      </div>
      
      <div className="max-w-[1800px] mx-auto px-6 py-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">        {/* Formulario principal - Columna principal */}
        <div className="space-y-6">          {/* Card de Información Básica - Colores Suaves */}
          <Card className="border-2 border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                <FileText className="h-5 w-5 text-slate-600" />
                Información de la Proforma
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Datos básicos del documento
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">              <div className="grid gap-6 md:grid-cols-3">
                <div>
                  <Label htmlFor="numero" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Número de Proforma *
                  </Label>
                  <Input
                    id="numero"
                    value={formData?.numeroProforma ?? ""}
                    placeholder={formData?.clienteId ? "Generando número..." : "Seleccione un cliente"}
                    readOnly
                    className={`h-11 text-sm border ${formData?.numeroProforma ? 'bg-blue-50 text-blue-900 font-semibold border-blue-300' : 'bg-slate-50 border-slate-300'} cursor-not-allowed`}
                  />
                  <p className="text-xs text-blue-500 mt-1">
                    {formData?.numeroProforma ? 
                      "🔄 Número generado automáticamente basado en el cliente" : 
                      "Selecciona un cliente para generar el número"
                    }
                  </p>
                  {errors.numeroProforma && <p className="text-sm text-red-500 mt-1">{errors.numeroProforma}</p>}
                </div>
                <div>
                  <Label htmlFor="fecha" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Fecha *
                  </Label>
                  <Input
                    id="fecha"
                    type="date"
                    value={formData?.fecha ?? ""}
                    readOnly
                    className="h-11 text-sm border border-slate-300 bg-slate-50 cursor-not-allowed"
                  />
                  <p className="text-xs text-slate-400 mt-1">Se usará la fecha de hoy al guardar</p>
                </div>
                <div>
                  <Label htmlFor="km" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Kilometraje
                  </Label>
                  <Input
                    id="km"
                    type="number"
                    min="0"
                    value={formData?.km ?? ""}
                    onChange={e => setFormData((prev: typeof formData) => ({ ...prev, km: e.target.value }))}
                    className="h-11 text-sm border border-slate-300 focus:border-slate-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">Ingrese el kilometraje actual del vehículo</p>
                </div>
              </div>
            </CardContent>
          </Card>          {/* Card de Cliente y Vehículo - Colores Suves */}
          <Card className="border-2 border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                👤 Cliente y Vehículo
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Selecciona el cliente y el vehículo para la proforma
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">              <div className="grid gap-6 md:grid-cols-2 mb-6">
                <div>
                  <Label htmlFor="cliente" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Cliente *
                  </Label>                  <div className="flex gap-2 items-center">
                    <Select 
                      value={formData?.clienteId} 
                      onValueChange={handleClienteChange}
                    >
                      <SelectTrigger className={`h-11 text-sm border ${errors.clienteId ? "border-red-500" : "border-slate-300"} focus:border-slate-400`}>
                        <SelectValue placeholder="Seleccionar cliente" />
                      </SelectTrigger>
                      <SelectContent>
                        {clientes.map((cliente) => (
                          <SelectItem key={cliente.id} value={cliente.id.toString()}>
                            {cliente.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-xs text-blue-500 mt-1">✏️ Puedes cambiar el cliente - el número se regenerará automáticamente</p>
                  {clienteSeleccionado && (
                    <div className="mt-2 p-2 bg-slate-50 rounded border border-slate-200 text-xs">
                      <p className="font-medium text-slate-600">RUC: {clienteSeleccionado.ruc}</p>
                      <p className="text-slate-500">Tel: {clienteSeleccionado.telefono}</p>
                    </div>
                  )}
                  {errors.clienteId && <p className="text-sm text-red-500 mt-1">{errors.clienteId}</p>}
                </div>
                <div>
                  <Label htmlFor="vehiculo" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Vehículo {vehiculoComboHabilitado ? '*' : '(opcional)'}
                  </Label>
                  <Select 
                    value={formData?.vehiculoId} 
                    onValueChange={(value) => {
                      setFormData((prev: any) => ({ ...prev, vehiculoId: value }));
                      const vehiculo = vehiculosFiltrados.find(v => v.id.toString() === value);
                      setVehiculoSeleccionado(vehiculo);
                    }}
                    disabled={!vehiculoComboHabilitado}
                  >
                    <SelectTrigger className={`h-11 text-sm border ${errors.vehiculoId ? "border-red-500" : "border-slate-300"} ${vehiculoComboHabilitado ? "focus:border-slate-400" : "bg-slate-50 cursor-not-allowed"}`}>
                      <SelectValue placeholder={vehiculoComboHabilitado ? "Seleccionar vehículo" : "Sin vehículos disponibles"} />
                    </SelectTrigger>
                    <SelectContent>
                      {vehiculosFiltrados.map((vehiculo) => (
                        <SelectItem key={vehiculo.id} value={vehiculo.id.toString()}>
                          {vehiculo.marca} {vehiculo.modelo} - {vehiculo.placa}
                        </SelectItem>
                      ))}                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-400 mt-1">{vehiculoComboHabilitado ? "Selecciona el vehículo del cliente" : "Selecciona un cliente primero"}</p>
                  {vehiculoSeleccionado && (
                    <div className="mt-2 p-2 bg-slate-50 rounded border border-slate-200 text-xs">
                      <p className="font-medium text-slate-600">Año: {vehiculoSeleccionado.anio}</p>
                      <p className="text-slate-500">Color: {vehiculoSeleccionado.color}</p>
                    </div>
                  )}
                  {errors.vehiculoId && <p className="text-sm text-red-500 mt-1">{errors.vehiculoId}</p>}
                </div>
              </div>              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label htmlFor="descripcion" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Descripción del trabajo *
                  </Label>
                  <Input
                    id="descripcion"
                    placeholder="Mantenimiento preventivo"
                    value={formData?.descripcion ?? ""}
                    onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, descripcion: e.target.value }))}
                    className={`h-11 text-sm border ${errors.descripcion ? "border-red-500" : "border-slate-300"} focus:border-slate-400`}
                  />
                  {errors.descripcion && <p className="text-sm text-red-500 mt-1">{errors.descripcion}</p>}
                </div>
                <div>
                  <Label htmlFor="km2" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Kilometraje
                  </Label>
                  <Input
                    id="km2"
                    type="number"
                    min="0"
                    placeholder="45,000"
                    value={formData?.km ?? ""}
                    onChange={e => setFormData((prev: typeof formData) => ({ ...prev, km: e.target.value }))}
                    className="h-11 text-sm border border-slate-300 focus:border-slate-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">Ingrese el kilometraje actual del vehículo</p>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2 mt-6">
                <div>
                  <Label htmlFor="regional" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Regional (Opcional)
                  </Label>
                  <Input
                    id="regional"
                    placeholder="Zona Norte, Zona Sur, etc."
                    value={formData?.regional ?? ""}
                    onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, regional: e.target.value }))}
                    className="h-11 text-sm border border-slate-300 focus:border-slate-400"
                  />
                  <p className="text-xs text-slate-400 mt-1">Campo opcional para identificar la región</p>
                </div>
              </div>
            </CardContent>
          </Card>{/* Lista de Items estilo Excel */}
          <Card className="border-2 border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between bg-slate-50 border-b border-slate-200">
              <div>
                <CardTitle className="text-lg font-semibold text-slate-700">📋 Items de la Proforma</CardTitle>
                <p className="text-sm text-slate-500 mt-1">
                  {items.length} items • Use las flechas para navegar • Enter para editar • Tab para avanzar
                </p>
                {errors.items && <p className="text-sm text-red-500 mt-1">{errors.items}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="border border-slate-300 bg-white text-slate-700">
                  Total: ${total.toFixed(2)}
                </Badge>
                <Button size="sm" onClick={() => agregarFilaEnPosicion(items.length)} className="bg-slate-600 hover:bg-slate-700">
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

                <div className="overflow-auto max-h-[600px] border rounded-lg">
                  <table className="excel-table">
                    <thead>
                      <tr>
                        <th className="excel-header row-number">#</th>
                        <th className="excel-header" style={{ minWidth: '120px' }}>📦 Código</th>
                        <th className="excel-header" style={{ minWidth: '300px' }}>📝 Descripción</th>
                        <th className="excel-header" style={{ minWidth: '80px' }}>🔢 Cant.</th>
                        <th className="excel-header" style={{ minWidth: '100px' }}>💰 Precio</th>
                        <th className="excel-header" style={{ minWidth: '100px' }}>💵 Total</th>
                        <th className="excel-header" style={{ minWidth: '80px' }}>⚙️</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Botón para insertar al inicio */}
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
                                <p className="text-lg font-medium text-gray-700">No hay items en la proforma</p>
                                <p className="text-sm text-gray-500 mt-1">
                                  Haz clic en "Agregar Fila" para comenzar a agregar productos
                                </p>
                              </div>
                              <Button onClick={() => agregarFilaEnPosicion(0)} className="mt-2">
                                <Plus className="h-4 w-4 mr-2" />
                                Agregar Primera Fila
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        items.map((item, rowIndex) => (
                          <React.Fragment key={item.id}>
                            {/* Botón para insertar antes de cada fila (excepto la primera, que ya tiene arriba) */}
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
                            {/* Fila de item existente */}
                            <tr key={`item-${item.id}`}>
                              {/* Número de fila */}
                              <td className="excel-cell row-number">{rowIndex + 1}</td>
                              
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
                                  placeholder="Ingrese código..."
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
                                  placeholder="Descripción del producto..."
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
                                  value={item.precioUnitario}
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
                                    setItems(prev => prev.map(i => i.id === item.id ? { ...i, precioUnitario: precio } : i))
                                  }}
                                  onKeyDown={(e) => handleKeyDown(e, rowIndex, 3)}
                                />
                              </td>

                              {/* Total calculado */}
                              <td className="excel-cell">
                                <div className="excel-input text-right font-bold text-green-700 bg-green-50">
                                  ${(item.cantidad * item.precioUnitario).toFixed(2)}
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
                </div>                {/* Fila de resumen */}
                {items.length > 0 && (
                  <div className="bg-slate-50 border-t-2 border-slate-300 p-4">
                    <div className="flex justify-between items-center">
                      <div className="text-sm text-slate-600">
                        📊 {items.length} items • Subtotal: ${subtotal.toFixed(2)} • IVA (15%): ${iva.toFixed(2)}
                      </div>
                      <div className="text-xl font-bold text-green-700">
                        💰 TOTAL: ${total.toFixed(2)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {/* Dropdown de coincidencias como portal superpuesto */}
              {typeof window !== 'undefined' && codigoActivoIdx !== null && codigoBusqueda.trim() !== "" && dropdownPos && (
                require('react-dom').createPortal(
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
                    {repuestos.filter(r =>
                      r.codigo.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
                      r.descripcion.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
                      (r.Cod_Clientes && r.Cod_Clientes.toLowerCase().includes(codigoBusqueda.toLowerCase()))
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
                            precioUnitario: r.precio,
                            categoria: r.categoria,
                            repuestoId: r.id,
                            stock: r.stock,
                          } : i));
                          setCodigoActivoIdx(null);
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#e6f0ff'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <div style={{ minWidth: 100, display: 'flex', flexDirection: 'column' }}>
                          <span className="font-mono text-sm text-blue-700" style={{ fontWeight: 500 }} title="Código Bodega">{r.codigo}</span>
                          {r.Cod_Clientes && (
                            <span className="font-mono text-xs text-gray-500" title="Código Cliente">Cli: {r.Cod_Clientes}</span>
                          )}
                        </div>
                        <span className="text-sm text-gray-800" style={{ flex: 1 }}>{r.descripcion}</span>
                      </div>
                    ))}
                    {repuestos.filter(r =>
                      r.codigo.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
                      r.descripcion.toLowerCase().includes(codigoBusqueda.toLowerCase()) ||
                      (r.Cod_Clientes && r.Cod_Clientes.toLowerCase().includes(codigoBusqueda.toLowerCase()))
                    ).length === 0 && (
                      <div style={{ padding: '12px 20px', color: '#999', fontSize: '15px', textAlign: 'center' }}>Sin coincidencias</div>
                    )}
                  </div>,
                  document.body
                )
              )}
            </CardContent>
          </Card>


        </div>        {/* Panel lateral - Resumen y Notas - STICKY */}
        <div className="space-y-6 sticky top-24 self-start">          {/* Card de Resumen Suavizada */}
          <Card className="border-2 border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-lg font-semibold text-slate-700 flex items-center gap-2">
                <Calculator className="h-5 w-5 text-slate-600" />
                💰 Resumen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 pb-4 text-sm">
              <div className="flex justify-between items-center p-2 bg-slate-50 rounded">
                <span className="font-semibold text-slate-600">Subtotal:</span>
                <span className="font-bold text-slate-700">${Number(subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center p-2 bg-slate-50 rounded">
                <span className="font-semibold text-slate-600">IVA (15%):</span>
                <span className="font-bold text-slate-700">${Number(iva).toFixed(2)}</span>
              </div>
              <div className="h-px bg-slate-200"></div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-300">
                <span className="text-base font-bold text-slate-700">TOTAL:</span>
                <span className="text-xl font-bold text-slate-800">${Number(total).toFixed(2)}</span>
              </div>
            </CardContent>
            <CardFooter className="pt-2 pb-4 px-4">
              <Button 
                className="w-full h-12 text-sm font-semibold bg-slate-700 hover:bg-slate-800 shadow-sm" 
                onClick={guardarCambios} 
                disabled={loading || items.length === 0}
              >
                <Save className="h-4 w-4 mr-2" />
                {loading ? "Guardando..." : "💾 Guardar Cambios"}
              </Button>
            </CardFooter>
          </Card>          {/* Card de Notas y Avisos Suavizada */}
          <Card className="border-2 border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200">
              <CardTitle className="text-lg font-semibold text-slate-700">📝 Notas y Avisos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div>
                <Label htmlFor="nota" className="text-sm font-semibold text-slate-600 mb-2 block">
                  📋 Nota / Aviso (Validez)
                </Label>
                <Textarea
                  id="nota"
                  value={formData?.notaAviso}
                  onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, notaAviso: e.target.value }))}
                  rows={3}
                  className="text-sm border border-slate-300 focus:border-slate-400"
                />
              </div>
              <div>
                <Label htmlFor="aviso" className="text-sm font-semibold text-slate-600 mb-2 block">
                  ⚠️ Aviso General
                </Label>
                <Textarea
                  id="aviso"
                  value={formData?.aviso}
                  onChange={(e) => setFormData((prev: typeof formData) => ({ ...prev, aviso: e.target.value }))}
                  rows={3}
                  className="text-sm border border-slate-300 focus:border-slate-400"
                />
              </div>
            </CardContent>          </Card>
        </div>
      </div>
      </div>

      {/* MODAL NUEVO CLIENTE Y VEHICULO */}
      {showNuevoClienteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-lg relative">
            <button className="absolute top-2 right-2 text-gray-500 hover:text-gray-700" onClick={() => setShowNuevoClienteModal(false)}>
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-lg font-bold mb-2">Nuevo Cliente y Vehículo</h2>
            {errorNuevoCliente && errorNuevoCliente.startsWith('<') ? (
              <div className="mb-2 p-2 border border-red-300 bg-red-50 rounded text-xs overflow-auto" dangerouslySetInnerHTML={{ __html: errorNuevoCliente }} />
            ) : errorNuevoCliente && (
              <p className="text-sm text-red-500 mb-2">{errorNuevoCliente}</p>
            )}
            <div className="grid gap-4 md:grid-cols-2 mb-4">
              <div>
                <Label>Nombre *</Label>
                <Input value={nuevoCliente.nombre} onChange={e => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })} />
              </div>
              <div>
                <Label>RUC *</Label>
                <Input value={nuevoCliente.ruc} onChange={e => setNuevoCliente({ ...nuevoCliente, ruc: e.target.value })} />
              </div>
              <div>
                <Label>Dirección</Label>
                <Input value={nuevoCliente.direccion} onChange={e => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })} />
              </div>
              <div>
                <Label>Teléfono</Label>
                <Input value={nuevoCliente.telefono} onChange={e => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })} />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={nuevoCliente.email} onChange={e => setNuevoCliente({ ...nuevoCliente, email: e.target.value })} />              </div>
            </div>
            <div className="flex items-center gap-2 mb-4">
              <input
                type="checkbox"
                checked={habilitarVehiculoModal}
                onChange={() => setHabilitarVehiculoModal(v => !v)}
                className="accent-blue-600 h-4 w-4"
                id="habilitarVehiculoModal"
              />
              <label htmlFor="habilitarVehiculoModal" className="text-sm cursor-pointer select-none">
                ¿Registrar información de vehículo?
              </label>
            </div>
            {habilitarVehiculoModal && (
              <>
                <h3 className="font-semibold mb-2 mt-2">Vehículo</h3>
                <div className="grid gap-4 md:grid-cols-2 mb-4">
                  <div>
                    <Label>Marca *</Label>
                    <Input value={nuevoVehiculo.marca} onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, marca: e.target.value })} />
                  </div>
                  <div>
                    <Label>Modelo *</Label>
                    <Input value={nuevoVehiculo.modelo} onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, modelo: e.target.value })} />
                  </div>
                  <div>
                    <Label>Año *</Label>
                    <Input value={nuevoVehiculo.anio} onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, anio: e.target.value })} />
                  </div>
                  <div>
                    <Label>Placa *</Label>
                    <Input value={nuevoVehiculo.placa} onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, placa: e.target.value.toUpperCase() })} />
                  </div>
                  <div>
                    <Label>Color</Label>
                    <Input value={nuevoVehiculo.color} onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, color: e.target.value })} />
                  </div>
                </div>
              </>            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNuevoClienteModal(false)}>Cancelar</Button>
              <Button onClick={async () => {
                setLoadingNuevoCliente(true);
                setErrorNuevoCliente("");
                // Validación simple
                const errores = [];
                if (!nuevoCliente.nombre.trim()) errores.push("Nombre del cliente");
                if (!nuevoCliente.ruc.trim()) errores.push("RUC del cliente");
                if (habilitarVehiculoModal) {
                  if (!nuevoVehiculo.marca.trim()) errores.push("Marca del vehículo");
                  if (!nuevoVehiculo.modelo.trim()) errores.push("Modelo del vehículo");
                  if (!nuevoVehiculo.anio.trim()) errores.push("Año del vehículo");
                  if (!nuevoVehiculo.placa.trim()) errores.push("Placa del vehículo");
                }
                
                if (errores.length > 0) {
                  setErrorNuevoCliente(`Campos requeridos: ${errores.join(", ")}`);
                  setLoadingNuevoCliente(false);
                  return;
                }
                
                // Verificar placa duplicada solo si se habilita el vehículo
                if (habilitarVehiculoModal) {
                  const placaDuplicada = vehiculos.find(
                    v => v.placa?.toLowerCase().trim() === nuevoVehiculo.placa.toLowerCase().trim()
                  );
                  if (placaDuplicada) {
                    toast({
                      title: "Error: Placa duplicada",
                      description: `Ya existe un vehículo con la placa ${nuevoVehiculo.placa}.`,
                      variant: "destructive"
                    });
                    setErrorNuevoCliente(`🚙 Ya existe un vehículo con placa ${nuevoVehiculo.placa}. Por favor, verifica el número de placa.`);
                    setLoadingNuevoCliente(false);
                    return;
                  }
                }
                
                try {
                  // Crear cliente
                  const clienteCreado = await apiClientes.create(nuevoCliente);
                  if (!clienteCreado || !clienteCreado.id) throw new Error("No se pudo crear el cliente");
                  
                  let vehiculoCreado = null;
                  if (habilitarVehiculoModal) {
                    // Crear vehículo solo si está habilitado
                    vehiculoCreado = await apiVehiculos.create({ ...nuevoVehiculo, cliente_id: clienteCreado.id });
                    if (!vehiculoCreado || !vehiculoCreado.id) throw new Error("No se pudo crear el vehículo");
                  }
                  
                  // Recargar listas completas desde la API para asegurar datos correctos
                  const clientesActualizados = await apiClientes.list();
                  const vehiculosActualizados = await apiVehiculos.list();                  // Actualizar clientes state
                  const finalClientes = [...clientesActualizados, clienteCreado]
                    .filter((c, idx, arr) => arr.findIndex((x) => x.id === c.id) === idx)
                    .filter((c) => c.nombre && c.ruc);
                  setClientes(finalClientes);
                  // Update vehicles state
                  const finalVehiculos = vehiculoCreado 
                    ? [...vehiculosActualizados, vehiculoCreado].filter((v: any, idx: number, arr: any[]) => arr.findIndex((x: any) => x.id === v.id) === idx)
                    : vehiculosActualizados;
                  setVehiculos(finalVehiculos);
                  // --- INICIO: Actualizaciones cruciales e inmediatas de estado para mostrar los datos ---
                  // Seleccionar el cliente y vehículo recién creados
                  setFormData((prev: typeof formData) => ({
                    ...prev,
                    clienteId: clienteCreado.id.toString(),
                    vehiculoId: vehiculoCreado ? vehiculoCreado.id.toString() : "",
                  }));
                  setClienteSeleccionado(clienteCreado);
                  // Filtrar vehículos del cliente y asegurar solo uno por id
                  const vehiculosForNewClient = finalVehiculos
                    .filter((v: any) => v.cliente_id === clienteCreado.id)
                    .filter((v: any) => v.marca && v.modelo && v.placa);
                  setVehiculosFiltrados(vehiculosForNewClient);
                  setVehiculoSeleccionado(vehiculoCreado || null);
                  // --- FIN: Actualizaciones cruciales ---
                  // Cerrar modal y limpiar
                  setShowNuevoClienteModal(false);
                  setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                  setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });
                  
                  toast({
                    title: "Éxito",
                    description: vehiculoCreado 
                      ? `Cliente "${clienteCreado.nombre}" y vehículo creados exitosamente.`
                      : `Cliente "${clienteCreado.nombre}" creado exitosamente.`,
                  });
                } catch (err: any) {
                  setErrorNuevoCliente(err?.message || (typeof err === "string" ? err : "Error al crear cliente o vehículo"));
                  toast({
                    title: "Error",
                    description: err?.message || "Error al crear cliente o vehículo",
                    variant: "destructive"
                  });                } finally {
                  setLoadingNuevoCliente(false);
                }
              }} disabled={loadingNuevoCliente}>
                {loadingNuevoCliente ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de errores de validación */}
      {showErrorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md mx-4">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Errores en el formulario
                </h3>
                <div className="text-left bg-red-50 border border-red-200 rounded-lg p-4">
                  <ul className="space-y-2">
                    {errorList.map((error, index) => (
                      <li key={index} className="flex items-start gap-2 text-red-700">
                        <span className="text-red-500 font-bold">•</span>
                        <span className="text-sm">{error}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="flex gap-3 justify-center">
                <Button 
                  onClick={() => setShowErrorModal(false)}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Entendido
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de cargando */}
      {showLoadingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md mx-4">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                Guardando cambios...
              </h3>
              <p className="text-sm text-gray-600">
                Por favor, espere mientras se actualizan los datos de la proforma.
              </p>
              <div className="flex justify-center space-x-2 mt-4">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Modal de éxito */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md mx-4">
            <div className="text-center space-y-6">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  ¡Proforma actualizada!
                </h3>
                <p className="text-gray-600">
                  Los cambios se han guardado correctamente. Serás redirigido a la vista de la proforma.
                </p>
              </div>
              <div className="flex gap-3 justify-center">
                <Button 
                  onClick={handleSuccessModalClose}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Aceptar
                </Button>
                
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
