"use client"
import React from "react"

import { useState, useEffect, useRef, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea" // <--- CORREGIDO AQUÍ
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Plus, Save, Trash2, Search, X, AlertCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiProformas, apiProformaItems, apiClientes, apiVehiculos, apiRepuestos } from "@/lib/api"
import { useToast } from "@/components/ui/use-toast";

interface Cliente {
  id: number;
  nombre: string;
  ruc: string;
  direccion: string;
  telefono: string;
  email: string;
}
interface Vehiculo {
  id: number;
  cliente_id: number;
  marca: string;
  modelo: string;
  anio: string;
  placa: string;
  color: string;
}
interface Repuesto {
  id: number;
  codigo: string;
  descripcion: string;
  precio: number;
  stock: number;
  categoria: string;
}
interface ItemProforma {
  id: number;
  repuestoId: number | null;
  codigo: string;
  descripcion: string;
  cantidad: number;
  precio: number;
  categoria: string;
  stockDisponible: number;
}

export default function NuevaProformaPage() {
  // Ref para el input activo y estado para la posición del dropdown
  const inputCodigoRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [dropdownPos, setDropdownPos] = useState<{top: number, left: number, width: number} | null>(null);
  // Estado para el índice del input activo y su valor
  const [codigoActivoIdx, setCodigoActivoIdx] = useState<number | null>(null);
  const [codigoBusqueda, setCodigoBusqueda] = useState("");
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [showManualTab, setShowManualTab] = useState(false);
  // Estados principales
  const [clienteId, setClienteId] = useState("");
  const [vehiculoId, setVehiculoId] = useState("");
  const [km, setKm] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);  const [items, setItems] = useState<ItemProforma[]>([]);
  const [notaAviso, setNotaAviso] = useState("Gracias por su preferencia. Estamos a su disposición para cualquier consulta.");
  const [aviso, setAviso] = useState("Los precios incluyen IVA.");
  const [regional, setRegional] = useState("");
  const router = useRouter()
  const { toast } = useToast();
  const [numeroProforma, setNumeroProforma] = useState("")

  const hoy = new Date()
  const fechaLocal = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`
  const [fecha, setFecha] = useState(fechaLocal)
  // Generar número de proforma con formato PRO-AAAA-###
  useEffect(() => {
    const generarNumeroProforma = async () => {
      try {
        // Obtener el año actual
        const anioActual = new Date().getFullYear();
        
        // Obtener todas las proformas (incluso las desactivadas) para que el número sea correlativo real
        const todasProformas = await apiProformas.listAll();
        
        // Filtrar proformas del año actual
        const proformasDelAnio = todasProformas.filter((p: any) => {
          const numero = p.numero || p.numeroProforma || "";
          return numero.startsWith(`PRO-${anioActual}-`);
        });
        
        if (proformasDelAnio.length === 0) {
          const numeroGenerado = `PRO-${anioActual}-001`;
          console.log("✅ Primera proforma del año:", numeroGenerado);
          setNumeroProforma(numeroGenerado);
          return;
        }

        // Extraer todos los números consecutivos del año actual (sin versiones)
        const numeros = proformasDelAnio
          .map((p: any) => {
            const numero = p.numero || p.numeroProforma || "";
            // Extraer solo el número base (sin versión -V)
            const match = numero.match(/PRO-\d{4}-(\d+)(-V\d+)?$/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n: number) => n > 0);

        const maxNumero = numeros.length > 0 ? Math.max(...numeros) : 0;
        const siguiente = maxNumero + 1;
        
        const numeroGenerado = `PRO-${anioActual}-${siguiente.toString().padStart(3, "0")}`;
        console.log("✅ Número de proforma generado:", numeroGenerado);
        setNumeroProforma(numeroGenerado);
      } catch (error) {
        console.error("❌ Error al generar número de proforma:", error);
        const anioActual = new Date().getFullYear();
        setNumeroProforma(`PRO-${anioActual}-001`);
        toast({
          title: "Error",
          description: "No se pudo generar el número de proforma automáticamente",
          variant: "destructive",
        });
      }
    };

    generarNumeroProforma();
  }, [toast]);

  // Estados derivados (definidos aquí para asegurar que siempre existan)
  const [vehiculosFiltrados, setVehiculosFiltrados] = useState<Vehiculo[]>([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null);
  const [vehiculoSeleccionado, setVehiculoSeleccionado] = useState<Vehiculo | null>(null);

  // Estado para controlar si el combo de vehículo está habilitado
  const [vehiculoComboHabilitado, setVehiculoComboHabilitado] = useState(false);

  // Listas deduplicadas usando useMemo
  const clientesUnicos = useMemo(() => {
    if (!clientes || clientes.length === 0) return [];
    
    const uniqueMap = new Map();
    clientes.forEach((cliente, index) => {
      if (cliente?.id && cliente?.nombre && cliente?.ruc) {
        // Usar combinación de ID e índice para keys únicas
        const uniqueKey = `${cliente.id}_${index}`;
        uniqueMap.set(cliente.id, { ...cliente, uniqueKey });
      }
    });
    return Array.from(uniqueMap.values());
  }, [clientes]);

  const vehiculosUnicos = useMemo(() => {
    if (!vehiculosFiltrados || vehiculosFiltrados.length === 0) return [];
    
    const uniqueMap = new Map();
    vehiculosFiltrados.forEach((vehiculo, index) => {
      if (vehiculo?.id && vehiculo?.marca && vehiculo?.modelo) {
        // Usar combinación de ID e índice para keys únicas
        const uniqueKey = `${vehiculo.id}_${index}`;
        uniqueMap.set(vehiculo.id, { ...vehiculo, uniqueKey });
      }
    });
    return Array.from(uniqueMap.values());
  }, [vehiculosFiltrados]);

  // Sincronizar clienteSeleccionado y vehiculosFiltrados cuando clientes o clienteId cambian
  useEffect(() => {
    const cliente = clientes.find((c) => c.id.toString() === clienteId) || null;
    setClienteSeleccionado(cliente);

    const vehiculosCliente = vehiculos.filter((v) => v.cliente_id?.toString() === clienteId);
    setVehiculosFiltrados(vehiculosCliente);

    // Asegurarse de que el vehículo seleccionado siga siendo válido para el nuevo cliente
    // Opcionalmente, si hay un solo vehículo para el nuevo cliente, seleccionarlo automáticamente
    if (vehiculoId && !vehiculosCliente.some(v => v.id.toString() === vehiculoId)) {
      setVehiculoId("");
      setVehiculoSeleccionado(null);
    } else if (vehiculoId) { // Si ya hay un vehiculoId, asegúrate de que el objeto esté bien seteado
      setVehiculoSeleccionado(vehiculosCliente.find(v => v.id.toString() === vehiculoId) || null);
    } else if (vehiculosCliente.length === 1) { // Si solo hay un vehículo para el cliente, seleccionarlo
        setVehiculoId(vehiculosCliente[0].id.toString());
        setVehiculoSeleccionado(vehiculosCliente[0]);
    } else { // Si no hay vehiculoId y múltiples vehiculos, deseleccionar
        setVehiculoSeleccionado(null);
    }
  }, [clienteId, clientes, vehiculos]);

  // Actualizar el estado del combo de vehículo cada vez que cambie el cliente seleccionado o la lista de vehículos filtrados
  useEffect(() => {
    if (clienteId && vehiculosFiltrados.length > 0) {
      setVehiculoComboHabilitado(true);
    } else {
      setVehiculoComboHabilitado(false);
      setVehiculoId(""); // Limpiar selección si no hay vehículos
      setVehiculoSeleccionado(null);
    }
  }, [clienteId, vehiculosFiltrados]);

  // Sincronizar vehiculoSeleccionado cuando vehiculoId cambia (y vehiculosFiltrados ya se ha actualizado)
  // Este useEffect es menos propenso a errores ahora porque vehiculosFiltrados ya es manejado
  // en el useEffect anterior cuando clienteId cambia.
  useEffect(() => {
    // Solo busca si vehiculosFiltrados tiene elementos y vehiculoId está seteado
    if (vehiculoId && vehiculosFiltrados.length > 0) {
        const vehiculo = vehiculosFiltrados.find((v) => v.id.toString() === vehiculoId) || null;
        setVehiculoSeleccionado(vehiculo);
    } else if (!vehiculoId) { // Si vehiculoId se vacía, asegurar que vehiculoSeleccionado sea null
        setVehiculoSeleccionado(null);
    }
  }, [vehiculoId, vehiculosFiltrados]); // Depende de vehiculosFiltrados para asegurar orden


  // Estados para búsqueda
  const [busquedaRepuesto, setBusquedaRepuesto] = useState("")
  const [repuestoSeleccionado, setRepuestoSeleccionado] = useState<Repuesto | null>(null)
  const [cantidad, setCantidad] = useState(1)
  // Estados exclusivos para item manual
  const [codigoManual, setCodigoManual] = useState("");
  const [precioManual, setPrecioManual] = useState(0)
  const [descripcionManual, setDescripcionManual] = useState("")
  const [cantidadManual, setCantidadManual] = useState(1);
  const [mostrarLista, setMostrarLista] = useState(false)

  const [repuestosFiltrados, setRepuestosFiltrados] = useState<Repuesto[]>([])

  // Estados para modal de nuevo cliente/vehículo
  const [showNuevoClienteModal, setShowNuevoClienteModal] = useState(false)
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' })
  const [nuevoVehiculo, setNuevoVehiculo] = useState({ marca: '', modelo: '', anio: '', placa: '', color: '' })
  const [loadingNuevoCliente, setLoadingNuevoCliente] = useState(false)
  const [errorNuevoCliente, setErrorNuevoCliente] = useState('')
  const [habilitarVehiculoModal, setHabilitarVehiculoModal] = useState(true);

  // Estados para modales de confirmación
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [confirmModalData, setConfirmModalData] = useState<{
    title: string;
    message: string;
    type: 'cliente' | 'vehiculo' | 'ambos';
    onConfirm: () => void;
    onCancel: () => void;
  } | null>(null)

  // Estados UI
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [mensaje, setMensaje] = useState("")
  
  // Estados para modales de guardado
  const [showLoadingModal, setShowLoadingModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorList, setErrorList] = useState<string[]>([])

  // Estado para habilitar/deshabilitar el llenado de vehículo
  const [habilitarVehiculo, setHabilitarVehiculo] = useState(true);

  // Función para mostrar modal de confirmación
  const mostrarConfirmacion = (data: {
    title: string;
    message: string;
    type: 'cliente' | 'vehiculo' | 'ambos';
    onConfirm: () => void;
    onCancel: () => void;
  }) => {
    setConfirmModalData(data);
    setShowConfirmModal(true);
  }

  // Cargar clientes, vehículos y repuestos reales
  useEffect(() => {
    const fetchData = async () => {
      try {
        const clientesData = await apiClientes.list();
        // Filtrar duplicados por ID
        const clientesUnicos = clientesData.filter((c: Cliente, index: number, arr: Cliente[]) => 
          c.id && c.nombre && arr.findIndex((x: Cliente) => x.id === c.id) === index
        );
        setClientes(clientesUnicos);
        
        const vehiculosData = await apiVehiculos.list();
        // Filtrar duplicados por ID
        const vehiculosUnicos = vehiculosData.filter((v: Vehiculo, index: number, arr: Vehiculo[]) => 
          v.id && arr.findIndex((x: Vehiculo) => x.id === v.id) === index
        );
        setVehiculos(vehiculosUnicos);
        let repuestos = [];
        try {
          const res = await apiRepuestos.list();
          repuestos = Array.isArray(res) ? res.map((r: any) => ({
            ...r,
            stock: Number(r.stock) - Number(r.stock_reservado || 0)
          })) : [];
        } catch (error) {
          setMensaje('❌ Error al cargar los repuestos.');
          repuestos = [];
        }
        setRepuestos(repuestos);
      } catch (error) {
        setMensaje('❌ Error general al cargar datos.');
        setClientes([]);
        setVehiculos([]);
        setRepuestos([]);
      }
    };
    fetchData();
  }, []);

  // Filtrar repuestos
  useEffect(() => {
    // Solo buscar si el input de búsqueda de repuesto está activo (no el de item manual)
    if (busquedaRepuesto.trim() === "") {
      setRepuestosFiltrados([])
      setMostrarLista(false)
    } else {
      const filtrados = repuestos.filter(
        (r) =>
          r.codigo.toLowerCase().includes(busquedaRepuesto.toLowerCase()) ||
          r.descripcion.toLowerCase().includes(busquedaRepuesto.toLowerCase()) ||
          (r.Cod_Clientes && r.Cod_Clientes.toLowerCase().includes(busquedaRepuesto.toLowerCase())),
      )
      setRepuestosFiltrados(filtrados)
      setMostrarLista(true)
    }
  }, [busquedaRepuesto, repuestos])

  // Calcular totales
  const subtotal = items.reduce((sum, item) => sum + item.cantidad * item.precio, 0)
  const iva = subtotal * 0.15 // 15% IVA Ecuador
  const total = subtotal + iva

  // Estados para navegación tipo Excel
  const [selectedCell, setSelectedCell] = useState<{row: number, col: number} | null>(null)
  const [editingCell, setEditingCell] = useState<{row: number, col: number} | null>(null)
  const cellRefs = useRef<(HTMLInputElement | null)[][]>([])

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
        return { ...item, [field]: field === 'cantidad' ? 1 : (field === 'precio' ? 0 : '') }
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
      precio: 0,
      categoria: 'Manual',
      stockDisponible: 0,
    }
    setItems(prev => [...prev, nuevaFila])
    setTimeout(() => {
      setSelectedCell({row: items.length, col: 0})
      focusCell(items.length, 0)
    }, 0)
  }

  // Permitir agregar fila en cualquier posición
  const agregarFilaEnPosicion = (pos: number) => {
    const nuevaFila = {
      id: Date.now(),
      repuestoId: null,
      codigo: '',
      descripcion: '',
      cantidad: 1,
      precio: 0,
      categoria: '',
      stockDisponible: 0,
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

  // Manejar cambio de cliente
  const handleClienteChange = (value: string) => {
    setClienteId(value)
    // El useEffect de clienteId ahora se encargará de actualizar vehiculosFiltrados y vehiculoSeleccionado
  }

  const handleVehiculoChange = (value: string) => {
    setVehiculoId(value)
  }

  const seleccionarRepuesto = (repuesto: Repuesto) => {
    setRepuestoSeleccionado(repuesto)
    setBusquedaRepuesto(`${repuesto.codigo} - ${repuesto.descripcion}`)
    setMostrarLista(false)
    setCantidad(1)
  }

  const limpiarSeleccion = () => {
    setRepuestoSeleccionado(null)
    setBusquedaRepuesto("")
    setCantidad(1)
    setMostrarLista(false)
  }

  // Permitir agregar item manual (sin repuesto)
  const agregarItem = () => {
    // Solo agregar si hay repuesto seleccionado (flujo repuesto)
    if (repuestoSeleccionado && typeof repuestoSeleccionado === 'object') {
      if (cantidad <= 0) {
        setMensaje("❌ La cantidad debe ser mayor a 0")
        return
      }
      if (cantidad > (repuestoSeleccionado?.stock ?? 0)) {
        setMensaje(`❌ Stock insuficiente. Disponible: ${repuestoSeleccionado?.stock ?? 0}`)
        return
      }
      const itemExistente = items.find((item) => item.repuestoId === repuestoSeleccionado?.id)
      if (itemExistente) {
        const nuevaCantidad = itemExistente.cantidad + cantidad
        if (nuevaCantidad > (repuestoSeleccionado?.stock ?? 0)) {
          setMensaje(`❌ Stock insuficiente. Ya tienes ${itemExistente.cantidad}`)
          return
        }
        setItems(
          items.map((item) =>
            item.repuestoId === repuestoSeleccionado?.id ? { ...item, cantidad: nuevaCantidad } : item,
          ),
        )
      } else {
        const nuevoItem: ItemProforma = {
          id: Date.now(),
          repuestoId: repuestoSeleccionado?.id ?? null,
          codigo: repuestoSeleccionado?.codigo ?? '',
          descripcion: repuestoSeleccionado?.descripcion ?? '',
          cantidad: cantidad,
          precio: repuestoSeleccionado?.precio ?? 0,
          categoria: repuestoSeleccionado?.categoria ?? '',
          stockDisponible: repuestoSeleccionado?.stock ?? 0,
        }
        setItems([...items, nuevoItem])
      }
      limpiarSeleccion()
      setMensaje(`✅ ${repuestoSeleccionado?.descripcion ?? ''} agregado`)
      setTimeout(() => setMensaje(""), 3000)
      return
    }
    // Si no hay repuesto seleccionado, no hacer nada aquí (el flujo manual es independiente)
  }

  const eliminarItem = (itemId: number) => {
    setItems(items.filter((item) => item.id !== itemId))
    setMensaje("✅ Item eliminado")
    setTimeout(() => setMensaje(""), 2000)
  }

  const actualizarCantidad = (itemId: number, nuevaCantidad: number) => {
    if (nuevaCantidad <= 0) {
      eliminarItem(itemId)
      return
    }
    const item = items.find((i) => i.id === itemId)
    if (item && nuevaCantidad > item.stockDisponible) {
      setMensaje(`❌ Stock insuficiente. Máximo: ${item.stockDisponible}`)
      return
    }
    setItems(items.map((item) => (item.id === itemId ? { ...item, cantidad: nuevaCantidad } : item)))
  }

  // Validar formulario
  const validarFormulario = () => {
    const errores: Record<string, string> = {};

    if (!numeroProforma.trim()) errores["numeroProforma"] = "El número de proforma es requerido";
    if (!clienteId) errores["clienteId"] = "Cliente es requerido";
    if (habilitarVehiculo && !vehiculoId) errores["vehiculoId"] = "Vehículo es requerido";
    if (!descripcion.trim()) errores["descripcion"] = "Descripción es requerida";
    // Permitir guardar sin items - se elimina la validación de items obligatorios

    setErrors(errores);
    
    // Si hay errores, mostrar modal
    if (Object.keys(errores).length > 0) {
      const listaErrores = Object.values(errores);
      setErrorList(listaErrores);
      setShowErrorModal(true);
      return false;
    }
    
    return true;
  }

  // Guardar proforma
  const guardarProforma = async () => {
    if (!validarFormulario()) {
      return;
    }
    
    // Mostrar modal de cargando
    setShowLoadingModal(true);
    setLoading(true);
    
    try {      // Guardar proforma principal
      const proformaData = {
        numero: numeroProforma,
        fecha,
        cliente_id: Number(clienteId),
        vehiculo_id: habilitarVehiculo ? (vehiculoId ? Number(vehiculoId) : null) : null,
        entidad_id: 1, // siempre enviar 1 (entidad principal)
        descripcion,
        subtotal: Number(subtotal),
        iva: Number(iva),
        total: Number(total),
        nota_aviso: notaAviso,
        aviso,
        kilometraje: km ? km : null,
        regional: regional || null,
        estado: "pendiente", // forzar siempre 'pendiente' al crear
        fecha_vencimiento: fecha,
        usuario_creacion: "sistema"
      }
      const res = await apiProformas.create(proformaData)
      // Guardar items (permitiendo items sin código y sin repuestoId)
      for (const item of items) {
        // Solo guardar items que tengan al menos descripción o cantidad > 0
        if (item.descripcion?.trim() || item.cantidad > 0) {
          await apiProformaItems.create({
            proforma_id: res.id,
            repuesto_id: item.repuestoId ?? null,
            codigo: item.codigo || '',
            descripcion: item.descripcion || '',
            cantidad: item.cantidad || 0,
            precio_unitario: item.precio || 0,
          })
        }
      }
      
      // --- ACTUALIZAR KILOMETRAJE DEL VEHÍCULO SI APLICA ---
      if (vehiculoId && km !== undefined && km !== null && km !== "") {
        try {
          await apiVehiculos.update(vehiculoId, { kilometraje: km })
        } catch (vehiculoError) {
          toast({
            title: "Advertencia: Kilometraje no actualizado en vehículo",
            description: "La proforma fue guardada, pero no se pudo actualizar el kilometraje del vehículo.",
            variant: "destructive"
          })
        }
      }
      // Ocultar modal de cargando y mostrar modal de éxito
      setShowLoadingModal(false);
      setShowSuccessModal(true);
      
    } catch (error) {
      console.error("Error:", error);
      setShowLoadingModal(false);
      setMensaje("❌ Error al guardar");
    } finally {
      setLoading(false);
    }
  }
  
  // Función para manejar el cierre del modal de éxito
  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    router.push('/proformas');
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa] py-6">
      <div className="container py-6 max-w-7xl mx-auto">
      {/* Header mejorado con diseño Euroman */}
      <div className="bg-white rounded-2xl shadow-lg border-2 border-[#1246a4]/20 p-6 mb-6">
        <div className="flex items-center gap-4">
          <Link href="/proformas">
            <Button variant="outline" size="lg" className="h-14 px-6 border-2 border-[#1246a4]/20 hover:border-[#1246a4]/40 rounded-xl">
              <ArrowLeft className="h-6 w-6 mr-2 text-[#1246a4]" />
              <span className="text-base font-semibold">Volver</span>
            </Button>
          </Link>
          <div className="h-12 w-px bg-[#1246a4]/20"></div>
          <div>
            <h1 className="text-3xl font-bold text-[#1246a4] flex items-center gap-3">
              <span className="text-4xl">📝</span>
              Nueva Proforma
            </h1>
            <p className="text-[#1246a4]/70 text-base font-medium mt-1">
              Complete los datos para generar una nueva proforma
            </p>
          </div>
        </div>
      </div>

      {/* Mensaje */}
      {mensaje && (
        <Alert
          className={`mb-4 ${mensaje.includes("✅") ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}
        >
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{mensaje}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Formulario */}
        <div className="lg:col-span-4 space-y-6">
          {/* Información básica */}
          <Card>
            <CardHeader>
              <CardTitle>Información Básica</CardTitle>
            </CardHeader>
            <CardContent>              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Número de Proforma *</Label>
                  <Input
                    value={numeroProforma}
                    placeholder={clienteId ? "Generando..." : "Seleccione un cliente primero"}
                    readOnly
                    className={`${clienteId && numeroProforma ? 'bg-blue-50 text-blue-900 font-semibold' : 'bg-gray-100'} cursor-not-allowed`}
                  />
                </div>
                <div>
                  <Label>Fecha</Label>
                  <Input type="date" value={fecha} readOnly disabled className="bg-gray-100 cursor-not-allowed" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Cliente y Vehículo */}
          <Card>
            <CardHeader>
              <CardTitle>Cliente y Vehículo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2 mb-4">
                <div>
                  <Label>Cliente *</Label>
                  <div className="flex gap-2 items-center">
                    <Select value={clienteId} onValueChange={handleClienteChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar cliente" />
                      </SelectTrigger>
                      <SelectContent>
                        {clientesUnicos.map((cliente, index) => (
                          <SelectItem key={`cliente-${cliente.id}-${index}`} value={cliente.id.toString()}>
                            {cliente.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowNuevoClienteModal(true)}>
                      + Nuevo
                    </Button>
                  </div>
                  {clienteSeleccionado && clienteSeleccionado.nombre && clienteSeleccionado.ruc && (
                    <div className="mt-1 p-2 bg-gray-50 rounded text-xs">
                      <p>RUC: {clienteSeleccionado.ruc}</p>
                      <p>Tel: {clienteSeleccionado.telefono}</p>
                    </div>
                  )}
                </div>

                <div>
                  <Label>Vehículo {vehiculoComboHabilitado ? '*' : '(opcional)'}</Label>
                  <Select value={vehiculoId} onValueChange={handleVehiculoChange} disabled={!vehiculoComboHabilitado}>
                    <SelectTrigger>
                      <SelectValue placeholder={vehiculoComboHabilitado ? "Seleccionar vehículo" : "Sin vehículos disponibles"} />
                    </SelectTrigger>
                    <SelectContent>
                      {vehiculosUnicos.map((vehiculo, index) => (
                        <SelectItem key={`vehiculo-${vehiculo.id}-${index}`} value={vehiculo.id.toString()}>
                          {vehiculo.marca} {vehiculo.modelo} - {vehiculo.placa}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {vehiculoSeleccionado && vehiculoComboHabilitado && (
                    <div className="mt-1 p-2 bg-gray-50 rounded text-xs">
                      <p>Año: {vehiculoSeleccionado.anio}</p>
                      <p>Color: {vehiculoSeleccionado.color}</p>
                    </div>
                  )}
                </div>
              </div>              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Descripción del trabajo *</Label>
                  <Input
                    placeholder="Mantenimiento preventivo"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Kilometraje</Label>
                  <Input placeholder="45,000" value={km} onChange={(e) => setKm(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 mt-3">
                <div>
                  <Label>Regional (Opcional)</Label>
                  <Input
                    placeholder="Zona Norte, Zona Sur, etc."
                    value={regional}
                    onChange={(e) => setRegional(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>{/* Modal para nuevo cliente y vehículo - Mejorado Euroman */}
          {showNuevoClienteModal && (
            <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black bg-opacity-50 p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl mx-auto relative max-h-[90vh] overflow-y-auto">
                {/* Header del modal con diseño Euroman */}
                <div className="sticky top-0 bg-gradient-to-r from-[#1246a4] to-[#0d3470] text-white rounded-t-2xl px-8 py-6 border-b-4 border-[#1246a4]/30">
                  <button 
                    className="absolute top-4 right-4 text-white hover:bg-white/20 rounded-full p-2 transition-all" 
                    onClick={() => setShowNuevoClienteModal(false)}
                  >
                    <X className="h-6 w-6" />
                  </button>
                  <div className="flex items-center gap-4">
                    <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
                      <span className="text-3xl">🆕</span>
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">Agregar Nuevo Cliente y Vehículo</h2>
                      <p className="text-blue-100 text-base mt-1">Complete la información del cliente y su vehículo</p>
                    </div>
                  </div>                </div>

                {/* Contenido del modal */}
                <div className="px-8 py-6">
                  {/* Sección Datos del Cliente */}
                  <div className="bg-gradient-to-br from-blue-50 to-white border-2 border-[#1246a4]/20 rounded-xl p-6 mb-6">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="bg-[#1246a4] p-2.5 rounded-lg">
                        <span className="text-2xl">👤</span>
                      </div>
                      <h3 className="text-xl font-bold text-[#1246a4]">Datos del Cliente</h3>
                      <div className="flex-1 h-0.5 bg-gradient-to-r from-[#1246a4]/30 to-transparent"></div>
                    </div>
                    
                    {/* Mostrar errores de validación */}
                    {errorNuevoCliente && (
                      <div className="mb-4 p-4 border-2 border-red-300 bg-red-50 rounded-xl">
                        <div className="flex items-start gap-3">
                          <span className="text-2xl">⚠️</span>
                          <div>
                            <p className="font-semibold text-red-800 text-base mb-1">Error de validación</p>
                            <p className="text-sm text-red-600">{errorNuevoCliente}</p>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <div className="grid gap-4 md:grid-cols-3">
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">👤</span>
                          <span>Nombre Completo *</span>
                        </Label>
                        <Input 
                          value={nuevoCliente.nombre} 
                          onChange={e => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })}
                          placeholder="Juan Pérez / Empresa S.A." 
                          className="h-12 text-base border-2 border-gray-300 focus:border-[#1246a4] focus:ring-[#1246a4]"
                        />
                      </div>
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">🆔</span>
                          <span>RUC / Cédula *</span>
                        </Label>
                        <Input 
                          value={nuevoCliente.ruc} 
                          onChange={e => setNuevoCliente({ ...nuevoCliente, ruc: e.target.value })}
                          placeholder="0987654321001" 
                          className="h-12 text-base border-2 border-gray-300 focus:border-[#1246a4] focus:ring-[#1246a4]"
                          maxLength={13}
                        />
                      </div>                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">📞</span>
                          <span>Teléfono *</span>
                        </Label>
                        <Input 
                          value={nuevoCliente.telefono} 
                          onChange={e => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                          placeholder="099-123-4567"
                          className="h-12 text-base border-2 border-gray-300 focus:border-[#1246a4] focus:ring-[#1246a4]"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">📍</span>
                          <span>Dirección *</span>
                        </Label>
                        <Input 
                          value={nuevoCliente.direccion} 
                          onChange={e => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                          placeholder="Av. Principal 123, Sector Norte"
                          className="h-12 text-base border-2 border-gray-300 focus:border-[#1246a4] focus:ring-[#1246a4]"
                        />
                      </div>                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">📧</span>
                          <span>Email *</span>
                        </Label>
                        <Input 
                          type="email"
                          value={nuevoCliente.email} 
                          onChange={e => setNuevoCliente({ ...nuevoCliente, email: e.target.value })}
                          placeholder="cliente@email.com"
                          className="h-12 text-base border-2 border-gray-300 focus:border-[#1246a4] focus:ring-[#1246a4]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Checkbox para habilitar vehículo */}
                  <div className="flex items-center gap-3 mb-6 p-4 bg-blue-50 border-2 border-[#1246a4]/20 rounded-xl">
                    <input
                      type="checkbox"
                      checked={habilitarVehiculoModal}
                      onChange={() => setHabilitarVehiculoModal(v => !v)}
                      className="accent-[#1246a4] h-6 w-6 cursor-pointer"
                      id="habilitarVehiculoModal"
                    />
                    <label htmlFor="habilitarVehiculoModal" className="text-base font-semibold text-gray-700 cursor-pointer select-none flex items-center gap-2">
                      <span className="text-xl">🚗</span>
                      <span>¿Registrar también la información del vehículo?</span>
                    </label>
                  </div>                  {/* Sección Información del Vehículo */}
                {habilitarVehiculoModal && (
                  <div className="bg-gradient-to-br from-green-50 to-white border-2 border-green-500/30 rounded-xl p-6 mb-6">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="bg-green-600 p-2.5 rounded-lg">
                        <span className="text-2xl">🚗</span>
                      </div>
                      <h3 className="text-xl font-bold text-green-800">Información del Vehículo</h3>
                      <div className="flex-1 h-0.5 bg-gradient-to-r from-green-500/30 to-transparent"></div>
                    </div>
                    
                    <div className="grid gap-4 md:grid-cols-3">
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">🚙</span>
                          <span>Marca del Vehículo *</span>
                        </Label>
                        <Input 
                          value={nuevoVehiculo.marca} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, marca: e.target.value })}
                          placeholder="Toyota, Chevrolet, Nissan..."
                          className="h-12 text-base border-2 border-gray-300 focus:border-green-500 focus:ring-green-500"
                        />
                      </div>
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">🚗</span>
                          <span>Modelo *</span>
                        </Label>
                        <Input 
                          value={nuevoVehiculo.modelo} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, modelo: e.target.value })}
                          placeholder="Corolla, Aveo, Sentra..."
                          className="h-12 text-base border-2 border-gray-300 focus:border-green-500 focus:ring-green-500"
                        />
                      </div>
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">📅</span>
                          <span>Año *</span>
                        </Label>
                        <Input 
                          value={nuevoVehiculo.anio} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, anio: e.target.value })}
                          placeholder="2020"
                          type="number"
                          min="1980"
                          max="2026"
                          className="h-12 text-base border-2 border-gray-300 focus:border-green-500 focus:ring-green-500"
                        />
                      </div>
                      <div>
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">🔢</span>
                          <span>Placa Vehicular *</span>
                        </Label>
                        <Input 
                          value={nuevoVehiculo.placa} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, placa: e.target.value.toUpperCase() })}
                          placeholder="ABC-1234"
                          style={{ textTransform: 'uppercase' }}
                          className="h-12 text-base font-mono font-bold tracking-wider border-2 border-gray-300 focus:border-green-500 focus:ring-green-500"
                          maxLength={8}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Label className="flex items-center gap-2 text-base font-semibold text-gray-700 mb-2">
                          <span className="text-xl">🎨</span>
                          <span>Color del Vehículo</span>
                        </Label>
                        <Input 
                          value={nuevoVehiculo.color} 
                          onChange={e => setNuevoVehiculo({ ...nuevoVehiculo, color: e.target.value })}
                          placeholder="Blanco, Negro, Azul, Gris Metalizado..."
                          className="h-12 text-base border-2 border-gray-300 focus:border-green-500 focus:ring-green-500"
                        />
                      </div>                    </div>
                  </div>
                )}
                
                {/* Footer con botones mejorados */}
                <div className="flex justify-end gap-4 pt-4 border-t-2 border-gray-200">
                  <Button 
                    variant="outline" 
                    onClick={() => setShowNuevoClienteModal(false)}
                    className="h-12 px-8 text-base font-semibold border-2 hover:bg-gray-100"
                  >
                    <X className="mr-2 h-5 w-5" />
                    Cancelar
                  </Button>                  <Button 
                    onClick={async () => {
                    setLoadingNuevoCliente(true);
                    setErrorNuevoCliente("");
                    // Validación detallada mejorada
                    const errores = [];
                    
                    // Validaciones del cliente
                    if (!nuevoCliente.nombre.trim()) {
                      errores.push("Nombre del cliente es requerido");
                    }
                    if (!nuevoCliente.ruc.trim()) {
                      errores.push("RUC/Cédula del cliente es requerido");
                    } else if (nuevoCliente.ruc.trim().length < 10) {
                      errores.push("RUC/Cédula debe tener al menos 10 dígitos");
                    }
                    if (!nuevoCliente.telefono.trim()) {
                      errores.push("Teléfono del cliente es requerido");
                    }
                    if (!nuevoCliente.email.trim()) {
                      errores.push("Email del cliente es requerido");
                    } else if (!/\S+@\S+\.\S+/.test(nuevoCliente.email)) {
                      errores.push("Email no es válido");
                    }
                    if (!nuevoCliente.direccion.trim()) {
                      errores.push("Dirección del cliente es requerida");
                    }
                    
                    // Validaciones del vehículo (si está habilitado)
                    if (habilitarVehiculoModal) {
                      if (!nuevoVehiculo.marca.trim()) errores.push("Marca del vehículo es requerida");
                      if (!nuevoVehiculo.modelo.trim()) errores.push("Modelo del vehículo es requerido");
                      if (!nuevoVehiculo.anio.trim()) {
                        errores.push("Año del vehículo es requerido");
                      } else if (isNaN(Number(nuevoVehiculo.anio)) || Number(nuevoVehiculo.anio) < 1900 || Number(nuevoVehiculo.anio) > new Date().getFullYear() + 1) {
                        errores.push("Año del vehículo no es válido");
                      }
                      if (!nuevoVehiculo.placa.trim()) errores.push("Placa del vehículo es requerida");
                    }
                    
                    if (errores.length > 0) {
                      setErrorNuevoCliente(errores.join(" • "));
                      setLoadingNuevoCliente(false);
                      return;
                    }
                    
                    // Verificar si ya existe un cliente con este RUC
                    const clienteExistente = clientes.find(c => c.ruc === nuevoCliente.ruc.trim());
                    if (clienteExistente) {
                      mostrarConfirmacion({
                        title: "🔍 Cliente Existente Encontrado",
                        message: `Ya existe un cliente con RUC ${nuevoCliente.ruc}: "${clienteExistente.nombre}". ¿Deseas usar este cliente existente en lugar de crear uno nuevo?`,
                        type: 'cliente',
                        onConfirm: async () => {
                          setShowConfirmModal(false);
                          
                          // Seleccionar el cliente existente
                          setClienteId(clienteExistente.id.toString());
                          setClienteSeleccionado(clienteExistente);
                          
                          // Filtrar vehículos de este cliente
                          const vehiculosDelCliente = vehiculos.filter(v => v.cliente_id === clienteExistente.id);
                          setVehiculosFiltrados(vehiculosDelCliente);
                          
                          // Verificar si también existe el vehículo
                          const vehiculoExistente = vehiculosDelCliente.find(v => 
                            v.placa.toLowerCase() === nuevoVehiculo.placa.toLowerCase().trim()
                          );
                          
                          if (vehiculoExistente) {
                            mostrarConfirmacion({
                              title: "🚗 Vehículo También Existe",
                              message: `También existe un vehículo con placa ${nuevoVehiculo.placa}: "${vehiculoExistente.marca} ${vehiculoExistente.modelo}". ¿Deseas usarlo?`,
                              type: 'vehiculo',
                              onConfirm: () => {
                                setShowConfirmModal(false);
                                setVehiculoId(vehiculoExistente.id.toString());
                                setVehiculoSeleccionado(vehiculoExistente);
                                setShowNuevoClienteModal(false);
                                setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                                setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });
                                setMensaje("✅ Cliente y vehículo existentes seleccionados");
                                setLoadingNuevoCliente(false);
                              },
                              onCancel: async () => {
                                setShowConfirmModal(false);
                                // Crear solo el vehículo
                                try {
                                  const vehiculoCreado = await apiVehiculos.create({ 
                                    ...nuevoVehiculo, 
                                    cliente_id: clienteExistente.id 
                                  });
                                  
                                  const vehiculoId = vehiculoCreado.success ? vehiculoCreado.id : vehiculoCreado.id;
                                  const vehiculoCompleto = {
                                    id: vehiculoId,
                                    cliente_id: clienteExistente.id,
                                    marca: nuevoVehiculo.marca,
                                    modelo: nuevoVehiculo.modelo,
                                    anio: nuevoVehiculo.anio,
                                    placa: nuevoVehiculo.placa,
                                    color: nuevoVehiculo.color
                                  };
                                  
                                  setVehiculos(prev => [...prev, vehiculoCompleto]);
                                  setVehiculosFiltrados(prev => [...prev, vehiculoCompleto]);
                                  setVehiculoId(vehiculoId.toString());
                                  setVehiculoSeleccionado(vehiculoCompleto);
                                  
                                  setShowNuevoClienteModal(false);
                                  setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                                  setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });
                                  setMensaje(`✅ Vehículo "${vehiculoCompleto.marca} ${vehiculoCompleto.modelo}" agregado al cliente existente`);
                                  setLoadingNuevoCliente(false);
                                } catch (error: any) {
                                  setErrorNuevoCliente(`Error al crear vehículo: ${error.message}`);
                                  setLoadingNuevoCliente(false);
                                }
                              }
                            });
                          } else {
                            // Crear solo el vehículo para el cliente existente
                            try {
                              const vehiculoCreado = await apiVehiculos.create({ 
                                ...nuevoVehiculo, 
                                cliente_id: clienteExistente.id 
                              });
                              
                              const vehiculoId = vehiculoCreado.success ? vehiculoCreado.id : vehiculoCreado.id;
                              const vehiculoCompleto = {
                                id: vehiculoId,
                                cliente_id: clienteExistente.id,
                                marca: nuevoVehiculo.marca,
                                modelo: nuevoVehiculo.modelo,
                                anio: nuevoVehiculo.anio,
                                placa: nuevoVehiculo.placa,
                                color: nuevoVehiculo.color
                              };
                              
                              setVehiculos(prev => [...prev, vehiculoCompleto]);
                              setVehiculosFiltrados([vehiculoCompleto]);
                              setVehiculoId(vehiculoId.toString());
                              setVehiculoSeleccionado(vehiculoCompleto);
                              
                              setShowNuevoClienteModal(false);
                              setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                              setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });
                              setMensaje(`✅ Vehículo "${vehiculoCompleto.marca} ${vehiculoCompleto.modelo}" agregado al cliente existente`);
                              setLoadingNuevoCliente(false);
                            } catch (error: any) {
                              setErrorNuevoCliente(`Error al crear vehículo: ${error.message}`);
                              setLoadingNuevoCliente(false);
                            }
                          }
                        },
                        onCancel: () => {
                          setShowConfirmModal(false);
                          setErrorNuevoCliente(`⚠️ Ya existe un cliente con RUC ${nuevoCliente.ruc}: "${clienteExistente.nombre}"`);
                          setLoadingNuevoCliente(false);
                        }
                      });
                      return;
                    }
                    
                    // Verificar si ya existe un vehículo con esta placa
                    const vehiculoExistentePorPlaca = vehiculos.find(v => 
                      v.placa.toLowerCase().trim() === nuevoVehiculo.placa.toLowerCase().trim()
                    );
                    if (vehiculoExistentePorPlaca) {
                      toast({
                        title: "Error: Placa duplicada",
                        description: `Ya existe un vehículo con la placa ${nuevoVehiculo.placa}.`,
                        variant: "destructive"
                      });
                      setErrorNuevoCliente(`🚙 Ya existe un vehículo con placa ${nuevoVehiculo.placa}. Por favor, verifica el número de placa.`);
                      setLoadingNuevoCliente(false);
                      return;
                    }
                    try {
                      console.log("🔄 Creando cliente:", nuevoCliente);
                      // Crear cliente
                      const responseCliente = await apiClientes.create(nuevoCliente);
                      console.log("✅ Respuesta cliente:", responseCliente);
                      
                      let clienteId;
                      if (responseCliente.success && responseCliente.id) {
                        clienteId = responseCliente.id;
                      } else if (responseCliente.id) {
                        clienteId = responseCliente.id;
                      } else {
                        throw new Error("No se obtuvo ID del cliente creado");
                      }
                      
                      if (habilitarVehiculoModal) {
                        console.log("🔄 Creando vehículo para cliente ID:", clienteId);
                        // Crear vehículo
                        const vehiculoData = { ...nuevoVehiculo, cliente_id: clienteId };
                        console.log("🚗 Datos del vehículo:", vehiculoData);
                        const responseVehiculo = await apiVehiculos.create(vehiculoData);
                        console.log("✅ Respuesta vehículo:", responseVehiculo);
                        
                        let vehiculoId;
                        if (responseVehiculo.success && responseVehiculo.id) {
                          vehiculoId = responseVehiculo.id;
                        } else if (responseVehiculo.id) {
                          vehiculoId = responseVehiculo.id;
                        } else {
                          throw new Error("No se obtuvo ID del vehículo creado");
                        }

                        console.log("🔄 Recargando listas desde API...");
                        // Recargar listas completas desde la API para asegurar datos correctos
                        const clientesActualizados = await apiClientes.list();
                        const vehiculosActualizados = await apiVehiculos.list();
                        console.log("📋 Clientes actualizados:", clientesActualizados.length);
                        console.log("🚗 Vehículos actualizados:", vehiculosActualizados.length);

                        // Crear objetos completos de cliente y vehículo
                        const clienteCompleto = {
                          id: clienteId,
                          nombre: nuevoCliente.nombre,
                          ruc: nuevoCliente.ruc,
                          direccion: nuevoCliente.direccion,
                          telefono: nuevoCliente.telefono,
                          email: nuevoCliente.email
                        };

                        const vehiculoCompleto = {
                          id: vehiculoId,
                          cliente_id: clienteId,
                          marca: nuevoVehiculo.marca,
                          modelo: nuevoVehiculo.modelo,
                          anio: nuevoVehiculo.anio,
                          placa: nuevoVehiculo.placa,
                          color: nuevoVehiculo.color
                        };

                        // Actualizar listas de forma más simple y directa
                        setClientes(prev => {
                          const clientesMap = new Map();
                          // Agregar existentes
                          prev.forEach(c => {
                            if (c.id && c.nombre && c.ruc) {
                              clientesMap.set(c.id, c);
                            }
                          });
                          // Agregar el nuevo
                          clientesMap.set(clienteId, clienteCompleto);
                          return Array.from(clientesMap.values());
                        });

                        setVehiculos(prev => {
                          const vehiculosMap = new Map();
                          // Agregar existentes
                          prev.forEach(v => {
                            if (v.id) {
                              vehiculosMap.set(v.id, v);
                            }
                          });
                          // Agregar el nuevo
                          vehiculosMap.set(vehiculoId, vehiculoCompleto);
                          return Array.from(vehiculosMap.values());
                        });

                        // Seleccionar inmediatamente sin delay
                        console.log("🎯 Seleccionando cliente y vehículo creados...");
                        
                        setClienteId(clienteId.toString());
                        setClienteSeleccionado(clienteCompleto);
                        setVehiculosFiltrados([vehiculoCompleto]);
                        setVehiculoId(vehiculoId.toString());
                        setVehiculoSeleccionado(vehiculoCompleto);
                        
                        console.log("✅ Cliente seleccionado:", clienteCompleto);
                        console.log("✅ Vehículo seleccionado:", vehiculoCompleto);

                        // Mensaje de éxito
                        setMensaje(`✅ Cliente "${clienteCompleto.nombre}" y vehículo "${vehiculoCompleto.marca} ${vehiculoCompleto.modelo}" creados exitosamente`);
                        
                        // Cerrar modal y limpiar
                        setShowNuevoClienteModal(false);
                        setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                        setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });
                        
                        // Limpiar mensaje de éxito después de 5 segundos
                        setTimeout(() => setMensaje(""), 5000);
                      } else {
                        // Solo crear cliente
                        console.log("🔄 Solo creando cliente...");
                        const clienteCompleto = {
                          id: clienteId,
                          nombre: nuevoCliente.nombre,
                          ruc: nuevoCliente.ruc,
                          direccion: nuevoCliente.direccion,
                          telefono: nuevoCliente.telefono,
                          email: nuevoCliente.email
                        };

                        setClientes(prev => [...prev, clienteCompleto]);
                        setClienteId(clienteId.toString());
                        setClienteSeleccionado(clienteCompleto);

                        setShowNuevoClienteModal(false);
                        setNuevoCliente({ nombre: '', ruc: '', direccion: '', telefono: '', email: '' });
                        setNuevoVehiculo({ marca: '', modelo: '', anio: '', placa: '', color: '' });

                        setMensaje(`✅ Cliente "${clienteCompleto.nombre}" creado exitosamente`);
                        setTimeout(() => setMensaje(""), 5000);
                      }
                    } catch (err: any) {
                      console.error("❌ Error completo al crear cliente/vehículo:", err);
                      
                      let errorMsg = "Error desconocido";
                      
                      // Intentar parsear el error si es JSON
                      try {
                        if (err?.message && err.message.startsWith("{")) {
                          const errorData = JSON.parse(err.message);
                          errorMsg = errorData.message || errorData.error || errorMsg;
                        } else if (err?.message) {
                          errorMsg = err.message;
                        } else if (typeof err === "string") {
                          errorMsg = err;
                        } else if (err?.error) {
                          errorMsg = err.error;
                        }
                      } catch (parseError) {
                        // Si no se puede parsear, usar el mensaje original
                        errorMsg = err?.message || "Error al procesar la respuesta del servidor";
                      }
                      
                      // Si es un error de JSON, es probable que el servidor esté devolviendo HTML
                      if (errorMsg.includes("Unexpected token") || errorMsg.includes("JSON")) {
                        errorMsg = "El servidor devolvió una respuesta inválida. Revisa la configuración del servidor PHP.";
                      }
                      
                      // Mensajes específicos para errores comunes
                      if (errorMsg.includes("Duplicate entry") && errorMsg.includes("ruc")) {
                        errorMsg = "🚗 Ya existe un cliente con este RUC. Por favor, verifica el número.";
                      } else if (errorMsg.includes("Ya existe un cliente con este RUC")) {
                        errorMsg = "⚠️ Ya existe un cliente registrado con este RUC";
                      } else if (errorMsg.includes("Duplicate entry") && errorMsg.includes("placa")) {
                        errorMsg = "🚙 Ya existe un vehículo registrado con esta placa. Por favor, verifica el número de placa.";
                      } else if (errorMsg.includes("Ya existe un vehículo con esta placa")) {
                        errorMsg = "⚠️ Ya existe un vehículo registrado con esta placa";
                      }
                      
                      setErrorNuevoCliente(errorMsg);
                      setMensaje(`❌ ${errorMsg}`);
                    } finally {                      setLoadingNuevoCliente(false);
                    }
                  }} 
                  disabled={loadingNuevoCliente}
                  className="h-12 px-8 text-base font-semibold bg-[#1246a4] hover:bg-[#0d3470] text-white"
                >
                    {loadingNuevoCliente ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Guardando...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-5 w-5" />
                        Guardar Cliente {habilitarVehiculoModal && "y Vehículo"}
                      </>                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          )}



          {/* Lista de Items estilo Excel */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50 border-b">
              <div>
                <CardTitle className="text-xl font-semibold text-slate-800">📋 Items de la Proforma</CardTitle>
                <p className="text-sm text-slate-600 mt-1">
                  {items.length} items • Use las flechas para navegar • Enter para editar • Tab para avanzar
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-white">
                  Total: ${total.toFixed(2)}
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

                              {/* Total calculado */}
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

                {/* Fila de resumen */}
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
                            precio: r.precio,
                            categoria: r.categoria,
                            repuestoId: r.id,
                            stockDisponible: r.stock,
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
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap ${r.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          Stock: {r.stock}
                        </span>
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
        </div>

        {/* Totales y notas */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resumen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 pb-3">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>IVA (15%):</span>
                <span>${iva.toFixed(2)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold">
                <span>TOTAL:</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </CardContent>
            <CardFooter className="pt-2">
              <Button className="w-full" onClick={guardarProforma} disabled={loading}>
                <Save className="h-4 w-4 mr-2" />
                {loading ? "Guardando..." : "Guardar Proforma"}
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Notas y Avisos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label htmlFor="notaAviso" className="text-sm">Nota / Aviso (Validez)</Label>
                <Textarea
                  id="notaAviso"
                  value={notaAviso}
                  onChange={(e) => setNotaAviso(e.target.value)}
                  rows={2}
                  className="text-sm"
                />
              </div>
              <div>
                <Label htmlFor="avisoGeneral" className="text-sm">Aviso General</Label>
                <Textarea
                  id="avisoGeneral"
                  value={aviso}
                  onChange={(e) => setAviso(e.target.value)}
                  rows={2}
                  className="text-sm"
                />
              </div>
            </CardContent>          </Card>
        </div>
      </div>
      </div>

      {/* Modal de Confirmación */}
      {showConfirmModal && confirmModalData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {confirmModalData.title}
              </h3>
              <p className="text-sm text-gray-600 mb-6 whitespace-pre-line">
                {confirmModalData.message}
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={confirmModalData.onCancel}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
                >
                  No, mantener nuevo
                </button>
                <button
                  onClick={confirmModalData.onConfirm}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  Sí, usar existente
                </button>
              </div>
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
                Guardando proforma...
              </h3>
              <p className="text-sm text-gray-600">
                Por favor, espere mientras se crea la nueva proforma.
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
                  ¡Proforma creada!
                </h3>
                <p className="text-gray-600">
                  La proforma {numeroProforma} se ha creado correctamente.
                </p>
              </div>
              <div className="flex gap-3 justify-center">
                <Button 
                  onClick={handleSuccessModalClose}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Ver Proformas
                </Button>                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowSuccessModal(false);
                    // Limpiar formulario para crear otra
                    setNumeroProforma("");
                    setClienteId("");
                    setVehiculoId("");
                    setDescripcion("");
                    setItems([]);
                    setMensaje("");
                    // El número se generará automáticamente cuando se seleccione un cliente
                  }}
                >
                  Crear Otra
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
