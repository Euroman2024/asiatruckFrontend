"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Save, Car, Search, Users } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import { apiVehiculos, apiClientes } from "@/lib/api"
import { useToast } from "@/hooks/use-toast"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface VehiculoData {
  cliente_id: number | ""
  marca: string
  modelo: string
  anio: string
  placa: string
  color: string
  vin: string
  motor: string
  combustible: string
  transmision: string
  kilometraje: string
  estado: string
}

const estados = ["activo", "inactivo"]
const combustibles = ["Gasolina", "Diésel", "Eléctrico", "Híbrido"]
const transmisiones = ["Manual", "Automática", "CVT"]

export default function EditarVehiculoPage() {
  const router = useRouter()
  const params = useParams()
  const id = params?.id as string
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formData, setFormData] = useState<VehiculoData | null>(null)
  const [clientes, setClientes] = useState<{ id: number; nombre: string; email?: string; telefono?: string }[]>([])
  const [busquedaCliente, setBusquedaCliente] = useState("")
  const [vehiculosExistentes, setVehiculosExistentes] = useState<any[]>([])
  const [clienteSeleccionado, setClienteSeleccionado] = useState<number | null>(null)
  const [placaOriginal, setPlacaOriginal] = useState<string>("")
  useEffect(() => {
    if (!id) return
    apiVehiculos.get(id).then((data) => {
      setFormData({
        cliente_id: data.cliente_id ?? "",
        marca: data.marca || "",
        modelo: data.modelo || "",
        anio: String(data.anio ?? ""),
        placa: data.placa || "",
        color: data.color || "",
        vin: data.vin || "",
        motor: data.motor || "",
        combustible: data.combustible || "Gasolina",
        transmision: data.transmision || "Manual",
        kilometraje: String(data.kilometraje ?? ""),
        estado: data.estado || "activo",
      })
      setPlacaOriginal(data.placa || "")
      setClienteSeleccionado(data.cliente_id ?? null)
    })
  }, [id])

  useEffect(() => {
    apiClientes.list().then((data) => {
      setClientes(Array.isArray(data) ? data.map((c: any) => ({ 
        id: c.id, 
        nombre: c.nombre,
        email: c.email || '',
        telefono: c.telefono || ''
      })) : [])
    })
    apiVehiculos.list().then((data) => {
      setVehiculosExistentes(Array.isArray(data) ? data : [])
    })
  }, [id])
  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}
    if (!formData) return false
    if (!formData.marca.trim()) nuevosErrores.marca = "La marca es requerida"
    if (!formData.modelo.trim()) nuevosErrores.modelo = "El modelo es requerido"
    if (!formData.anio.trim()) nuevosErrores.anio = "El año es requerido"
    if (!formData.placa.trim()) nuevosErrores.placa = "La placa es requerida"
    if (!formData.color.trim()) nuevosErrores.color = "El color es requerido"
    if (!formData.kilometraje.trim()) nuevosErrores.kilometraje = "El kilometraje es requerido"
    
    // Validar placa duplicada solo si cambió la placa
    if (formData.placa.toLowerCase().trim() !== placaOriginal.toLowerCase().trim()) {
      const placaDuplicada = vehiculosExistentes.find(
        v => v.placa.toLowerCase().trim() === formData.placa.toLowerCase().trim()
      )
      if (placaDuplicada) {
        nuevosErrores.placa = `Ya existe un vehículo con la placa ${formData.placa}`
        toast({
          title: "Error: Placa duplicada",
          description: `Ya existe un vehículo con la placa ${formData.placa}.`,
          variant: "destructive"
        })
      }
    }
    
    setErrors(nuevosErrores)
    return Object.keys(nuevosErrores).length === 0
  }
  const actualizarVehiculo = async () => {
    if (!formData || !validarFormulario()) return
    setLoading(true)
    try {
      const vehiculoData = {
        ...formData,
        anio: Number(formData.anio),
        kilometraje: Number(formData.kilometraje),
        cliente_id: formData.cliente_id ? Number(formData.cliente_id) : null,
      }
      // Convertir a x-www-form-urlencoded
      const urlEncoded = new URLSearchParams()
      Object.entries(vehiculoData).forEach(([key, value]) => {
        if (value !== undefined && value !== null) urlEncoded.append(key, String(value))
      })
      const resultado = await apiVehiculos.update(id, urlEncoded)
      console.log("Vehículo actualizado exitosamente:", resultado)
      
      // Toast de éxito
      toast({
        title: "✅ Vehículo actualizado exitosamente",
        description: `El vehículo ${formData.marca} ${formData.modelo} con placa ${formData.placa} ha sido actualizado correctamente.`,
        duration: 5000,
      })
      
      console.log("Toast de éxito mostrado")
      
      // Redirigir después de un delay
      setTimeout(() => {
        router.push("/vehiculos")
      }, 2500)
    } catch (error: any) {
      console.error("Error al actualizar el vehículo:", error)
      
      // Toast de error
      toast({
        title: "❌ Error al actualizar vehículo",
        description: error?.response?.data?.message || "Ocurrió un error al intentar actualizar el vehículo. Por favor, intente nuevamente.",
        variant: "destructive",
        duration: 5000,
      })
      setLoading(false)
    }
  }
  
  const seleccionarCliente = (clienteId: number) => {
    setClienteSeleccionado(clienteId)
    setFormData(prev => prev ? { ...prev, cliente_id: clienteId } : prev)
    const cliente = clientes.find(c => c.id === clienteId)
    if (cliente) {
      setBusquedaCliente("")
    }
  }

  const clientesFiltrados = clientes.filter(cliente => 
    cliente.nombre.toLowerCase().includes(busquedaCliente.toLowerCase()) ||
    (cliente.email && cliente.email.toLowerCase().includes(busquedaCliente.toLowerCase())) ||
    (cliente.telefono && cliente.telefono.includes(busquedaCliente))
  )
  if (!formData) return <div className="container py-10">Cargando...</div>

  return (
    <div className="container py-10">
      <div className="flex items-center mb-6">
        <Link href="/vehiculos" className="mr-4">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Car className="h-8 w-8" />
          <div>
            <h1 className="text-3xl font-bold">Editar Vehículo</h1>
            <p className="text-muted-foreground">Modificar los datos del vehículo</p>
          </div>
        </div>
      </div>
      {Object.keys(errors).length > 0 && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">
            Por favor, corrija los errores en el formulario antes de continuar.
          </AlertDescription>
        </Alert>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Formulario de vehículo - 2 columnas */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Datos del Vehículo</CardTitle>
              <CardDescription className="text-sm">Modifique la información del vehículo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="marca" className="text-sm">Marca *</Label>
                  <Input id="marca" value={formData.marca} onChange={e => setFormData(prev => prev ? { ...prev, marca: e.target.value } : prev)} className={errors.marca ? "border-red-500 h-9" : "h-9"} />
                  {errors.marca && <p className="text-xs text-red-500">{errors.marca}</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="modelo" className="text-sm">Modelo *</Label>
                  <Input id="modelo" value={formData.modelo} onChange={e => setFormData(prev => prev ? { ...prev, modelo: e.target.value } : prev)} className={errors.modelo ? "border-red-500 h-9" : "h-9"} />
                  {errors.modelo && <p className="text-xs text-red-500">{errors.modelo}</p>}
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="anio" className="text-sm">Año *</Label>
                  <Input id="anio" type="number" value={formData.anio} onChange={e => setFormData(prev => prev ? { ...prev, anio: e.target.value } : prev)} className={errors.anio ? "border-red-500 h-9" : "h-9"} />
                  {errors.anio && <p className="text-xs text-red-500">{errors.anio}</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="placa" className="text-sm">Placa *</Label>
                  <Input id="placa" value={formData.placa} onChange={e => setFormData(prev => prev ? { ...prev, placa: e.target.value.toUpperCase() } : prev)} className={errors.placa ? "border-red-500 h-9" : "h-9"} />
                  {errors.placa && <p className="text-xs text-red-500">{errors.placa}</p>}
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="color" className="text-sm">Color *</Label>
                  <Input id="color" value={formData.color} onChange={e => setFormData(prev => prev ? { ...prev, color: e.target.value } : prev)} className={errors.color ? "border-red-500 h-9" : "h-9"} />
                  {errors.color && <p className="text-xs text-red-500">{errors.color}</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="kilometraje" className="text-sm">Kilometraje *</Label>
                  <Input id="kilometraje" type="number" value={formData.kilometraje} onChange={e => setFormData(prev => prev ? { ...prev, kilometraje: e.target.value } : prev)} className={errors.kilometraje ? "border-red-500 h-9" : "h-9"} />
                  {errors.kilometraje && <p className="text-xs text-red-500">{errors.kilometraje}</p>}
                </div>
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="vin" className="text-sm">VIN</Label>
                <Input id="vin" value={formData.vin} onChange={e => setFormData(prev => prev ? { ...prev, vin: e.target.value } : prev)} className="h-9" />
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="motor" className="text-sm">Motor</Label>
                <Input id="motor" value={formData.motor} onChange={e => setFormData(prev => prev ? { ...prev, motor: e.target.value } : prev)} className="h-9" />
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="combustible" className="text-sm">Combustible</Label>
                  <select id="combustible" value={formData.combustible} onChange={e => setFormData(prev => prev ? { ...prev, combustible: e.target.value } : prev)} className="w-full border rounded px-2 py-1.5 h-9 text-sm">
                    {combustibles.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="transmision" className="text-sm">Transmisión</Label>
                  <select id="transmision" value={formData.transmision} onChange={e => setFormData(prev => prev ? { ...prev, transmision: e.target.value } : prev)} className="w-full border rounded px-2 py-1.5 h-9 text-sm">
                    {transmisiones.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="estado" className="text-sm">Estado</Label>
                <select id="estado" value={formData.estado} onChange={e => setFormData(prev => prev ? { ...prev, estado: e.target.value } : prev)} className="w-full border rounded px-2 py-1.5 h-9 text-sm">
                  {estados.map(e => <option key={e} value={e}>{e.charAt(0).toUpperCase() + e.slice(1)}</option>)}
                </select>
              </div>
              
              <div className="space-y-1">
                <Label htmlFor="cliente_id" className="text-sm">
                  Dueño * {formData.cliente_id && (
                    <span className="text-green-600 font-medium text-xs">
                      (Seleccionado: {clientes.find(c => c.id === formData.cliente_id)?.nombre})
                    </span>
                  )}
                </Label>
                <p className="text-xs text-muted-foreground">
                  Seleccione un cliente de la tabla lateral
                </p>
                <div className="relative">
                  <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="busquedaCliente"
                    placeholder="Buscar cliente..."
                    value={busquedaCliente}
                    onChange={e => setBusquedaCliente(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
          <div className="flex gap-3 mt-4">
            <Button onClick={actualizarVehiculo} disabled={loading} className="flex-1 h-9">
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white mr-2"></div>
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-3.5 w-3.5" />
                  Guardar Cambios
                </>
              )}
            </Button>
            <Link href="/vehiculos" className="flex-1">
              <Button variant="outline" className="w-full h-9">
                Cancelar
              </Button>
            </Link>
          </div>
        </div>

        {/* Tabla de clientes - 3 columnas */}
        <div className="lg:col-span-3">
          <Card className="sticky top-4">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                <CardTitle className="text-lg">Clientes Disponibles</CardTitle>
              </div>
              <CardDescription className="text-sm">
                Haga clic en un cliente para seleccionarlo
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nombre, email o teléfono..."
                    value={busquedaCliente}
                    onChange={e => setBusquedaCliente(e.target.value)}
                    className="pl-8 h-9"
                  />
                </div>
                <div className="border rounded-md max-h-[650px] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead className="w-[40%]">Nombre</TableHead>
                        <TableHead className="w-[35%]">Email</TableHead>
                        <TableHead className="w-[25%]">Teléfono</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clientesFiltrados.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-12">
                            No se encontraron clientes
                          </TableCell>
                        </TableRow>
                      ) : (
                        clientesFiltrados.map(cliente => (
                          <TableRow
                            key={cliente.id}
                            className={`cursor-pointer transition-colors ${
                              clienteSeleccionado === cliente.id 
                                ? 'bg-primary/10 hover:bg-primary/20' 
                                : 'hover:bg-muted'
                            }`}
                            onClick={() => seleccionarCliente(cliente.id)}
                          >
                            <TableCell className="font-medium">{cliente.nombre}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {cliente.email || '-'}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {cliente.telefono || '-'}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex justify-between items-center">
                  <p className="text-xs text-muted-foreground">
                    Total: {clientesFiltrados.length} cliente{clientesFiltrados.length !== 1 ? 's' : ''}
                  </p>
                  {clienteSeleccionado && (
                    <p className="text-xs text-green-600 font-medium">
                      ✓ Cliente seleccionado
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
