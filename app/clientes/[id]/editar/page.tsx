"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Save, Users } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { apiClientes } from "@/lib/api"
import { config } from "@/lib/config"

interface ClienteData {
  nombre: string
  ruc: string
  direccion: string
  telefono: string
  email: string
  estado: string
  notas: string
}

export default function EditarClientePage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [formData, setFormData] = useState<ClienteData>({
    nombre: "",
    ruc: "",
    direccion: "",
    telefono: "",
    email: "",
    estado: "activo",
    notas: "",
  })

  useEffect(() => {
    const fetchCliente = async () => {
      const clienteId = params.id as string
      if (!clienteId) return

      setLoading(true)
      setError(null)

      try {
        const response = await fetch(
          `${config.apiUrl}/api_clientes.php?id=${clienteId}`,
          {
            headers: {
              'ngrok-skip-browser-warning': 'any'
            }
          }
        )

        const data = await response.json()
        
        if (data.success && data.cliente) {
          setFormData({
            nombre: data.cliente.nombre || "",
            ruc: data.cliente.ruc || "",
            direccion: data.cliente.direccion || "",
            telefono: data.cliente.telefono || "",
            email: data.cliente.email || "",
            estado: data.cliente.estado || "activo",
            notas: data.cliente.notas || "",
          })
        } else {
          setError(data.message || 'Cliente no encontrado')
        }
      } catch (err) {
        console.error('Error al cargar el cliente:', err)
        setError('Error al cargar el cliente')
      } finally {
        setLoading(false)
      }
    }

    fetchCliente()
  }, [params.id])
  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}
    if (!formData.nombre.trim()) nuevosErrores.nombre = "El nombre es requerido"
    if (!formData.ruc.trim()) nuevosErrores.ruc = "El RUC/CI es requerido"
    else if (formData.ruc.length < 10) nuevosErrores.ruc = "El RUC/CI debe tener al menos 10 dígitos"
    if (!formData.telefono.trim()) nuevosErrores.telefono = "El teléfono es requerido"
    if (!formData.email.trim()) nuevosErrores.email = "El email es requerido"
    else if (!/\S+@\S+\.\S+/.test(formData.email)) nuevosErrores.email = "El email no es válido"
    if (!formData.direccion.trim()) nuevosErrores.direccion = "La dirección es requerida"
    setErrors(nuevosErrores)
    return Object.keys(nuevosErrores).length === 0
  }
  const guardarCliente = async () => {
    if (!validarFormulario()) return
    
    setSaving(true)
    try {
      const clienteId = params.id as string
      await apiClientes.update(clienteId, formData)
      setShowSuccessModal(true)
    } catch (error) {
      console.error("Error al actualizar el cliente:", error)
      setError("Error al guardar los cambios. Por favor, intente de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false)
    const clienteId = params.id as string
    router.push(`/clientes/${clienteId}`)
  }

  if (loading) {
    return (
      <div className="container py-10">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Cargando información del cliente...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container py-10">
        <div className="text-center">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <Link href="/clientes">
              <Button variant="outline">Volver a Clientes</Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header Sticky Suavizado - Consistente con Proformas */}
      <div className="sticky top-0 z-40 bg-white border-b-2 border-slate-200 shadow-sm">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/clientes/${params.id}`}>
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
                  <Users className="h-6 w-6 text-slate-600" />
                  Editar Cliente
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Actualiza la información del cliente
                </p>
              </div>
            </div>
            <Badge 
              variant="outline" 
              className="h-12 px-6 text-base border border-slate-300 bg-slate-50"
            >
              <Users className="h-5 w-5 mr-2" />
              {formData.nombre || 'Cliente'}
            </Badge>
          </div>
        </div>      </div>
      
      <div className="max-w-[1800px] mx-auto px-6 py-6">
      {/* Alertas de error con diseño consistente */}
      {Object.keys(errors).length > 0 && (
        <Alert className="mb-6 border-red-300 bg-red-50 shadow-sm">
          <AlertDescription className="flex items-start gap-3">
            <div className="mt-0.5">
              <div className="h-8 w-8 rounded-full bg-red-100 flex items-center justify-center">
                <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-red-800 mb-1">Se encontraron {Object.keys(errors).length} error(es)</h4>
              <p className="text-red-700 text-sm">Por favor, corrija los campos marcados antes de continuar.</p>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6">
        {/* Card de Información del Cliente - Estilo Consistente */}
        <Card className="border-2 border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50 border-b border-slate-200">
            <div>
              <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                <Users className="h-5 w-5 text-slate-600" />
                Información del Cliente
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Complete los campos marcados con asterisco (*)
              </CardDescription>
            </div>
          </CardHeader>          <CardContent className="pt-6">
            <div className="space-y-6">
              {/* Información básica */}
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label htmlFor="nombre" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Nombre completo *
                  </Label>
                  <Input
                    id="nombre"
                    placeholder="Ingrese el nombre completo"
                    value={formData.nombre}
                    onChange={(e) => setFormData((prev) => ({ ...prev, nombre: e.target.value }))}
                    className={`h-11 text-sm border ${
                      errors.nombre 
                        ? "border-red-500 focus-visible:ring-red-500 bg-red-50" 
                        : "border-slate-300 focus:border-slate-400"
                    }`}
                  />
                  {errors.nombre && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.nombre}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="ruc" className="text-sm font-semibold text-slate-600 mb-2 block">
                    RUC/Cédula *
                  </Label>
                  <Input
                    id="ruc"
                    placeholder="Ej: 1234567890001"
                    value={formData.ruc}
                    onChange={(e) => setFormData((prev) => ({ ...prev, ruc: e.target.value }))}
                    className={`h-11 text-sm border font-mono ${
                      errors.ruc 
                        ? "border-red-500 focus-visible:ring-red-500 bg-red-50" 
                        : "border-slate-300 focus:border-slate-400"
                    }`}
                  />
                  {errors.ruc && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.ruc}
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              {/* Información de contacto */}
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label htmlFor="telefono" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Teléfono *
                  </Label>
                  <Input
                    id="telefono"
                    placeholder="Ej: +593 99 123-4567"
                    value={formData.telefono}
                    onChange={(e) => setFormData((prev) => ({ ...prev, telefono: e.target.value }))}
                    className={`h-11 text-sm border ${
                      errors.telefono 
                        ? "border-red-500 focus-visible:ring-red-500 bg-red-50" 
                        : "border-slate-300 focus:border-slate-400"
                    }`}
                  />
                  {errors.telefono && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.telefono}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="email" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Email *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="ejemplo@email.com"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    className={`h-11 text-sm border ${
                      errors.email 
                        ? "border-red-500 focus-visible:ring-red-500 bg-red-50" 
                        : "border-slate-300 focus:border-slate-400"
                    }`}
                  />
                  {errors.email && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              {/* Ubicación y estado */}
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label htmlFor="direccion" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Dirección *
                  </Label>
                  <Input
                    id="direccion"
                    placeholder="Ej: Av. Principal 123, Quito"
                    value={formData.direccion}
                    onChange={(e) => setFormData((prev) => ({ ...prev, direccion: e.target.value }))}
                    className={`h-11 text-sm border ${
                      errors.direccion 
                        ? "border-red-500 focus-visible:ring-red-500 bg-red-50" 
                        : "border-slate-300 focus:border-slate-400"
                    }`}
                  />
                  {errors.direccion && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.direccion}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="estado" className="text-sm font-semibold text-slate-600 mb-2 block">
                    Estado
                  </Label>
                  <Select
                    value={formData.estado}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, estado: value }))}
                  >
                    <SelectTrigger className="h-11 text-sm border border-slate-300 focus:border-slate-400">
                      <SelectValue placeholder="Seleccionar estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="activo">Activo</SelectItem>
                      <SelectItem value="inactivo">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Notas */}
              <div>
                <Label htmlFor="notas" className="text-sm font-semibold text-slate-600 mb-2 block">
                  Notas adicionales
                  <span className="text-xs text-slate-400 font-normal ml-2">(opcional)</span>
                </Label>
                <Textarea
                  id="notas"
                  placeholder="Información adicional sobre el cliente, preferencias, historial, requerimientos especiales, etc..."
                  rows={5}
                  value={formData.notas}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notas: e.target.value }))}
                  className="text-sm border border-slate-300 focus:border-slate-400 resize-none"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Agregue información relevante que pueda ser útil para futuras interacciones
                </p>
              </div>
            </div>
          </CardContent>        </Card>

        {/* Botones de acción */}
        <div className="flex items-center justify-end gap-3 sticky bottom-4 bg-white border-2 border-slate-200 rounded-lg shadow-sm p-4">
          <Link href={`/clientes/${params.id}`}>
            <Button 
              variant="outline" 
              size="lg" 
              disabled={saving}
              className="h-12 px-6 border border-slate-300"
            >
              Cancelar
            </Button>
          </Link>
          <Button 
            onClick={guardarCliente} 
            disabled={saving} 
            size="lg"
            className="h-12 px-8 bg-slate-700 hover:bg-slate-800"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                Guardando...
              </>
            ) : (
              <>
                <Save className="mr-2 h-5 w-5" />
                Guardar Cambios
              </>
            )}          </Button>
        </div>
      </div>
      </div>

      {/* Modal de éxito */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md mx-4">
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
              </div>
              
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  ¡Cliente actualizado!
                </h3>
                <p className="text-slate-600 mt-2">
                  Los cambios se han guardado correctamente
                </p>
              </div>
              
              <div className="flex flex-col gap-2 pt-4">
                <Button 
                  onClick={handleSuccessModalClose}
                  className="w-full h-11 bg-slate-700 hover:bg-slate-800"
                >
                  Ver Detalle del Cliente
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowSuccessModal(false)
                    router.push('/clientes')
                  }}
                  className="w-full h-11 border border-slate-300"
                >
                  Ir a Lista de Clientes
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
