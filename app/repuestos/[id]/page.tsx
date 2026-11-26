"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Package, AlertTriangle, MapPin, DollarSign, Boxes, Tag, User, Calendar, Edit, Trash2 } from "lucide-react"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { config } from "@/lib/config"
import { FotoAdaptable } from "@/components/foto-adaptable"

interface Repuesto {
  id: number
  codigo: string
  descripcion: string
  categoria: string
  precio: number
  precio_iva: number
  stock: number
  stock_minimo: number
  proveedor: string
  ubicacion: string
  estado: string
  fecha_registro?: string
  fecha_actualizacion?: string
  notas?: string
  Cod_Clientes?: string
  /** Solo empresas con página web: la primera es la principal */
  imagenes?: string[]
  /** Solo empresas con el módulo de marcas */
  marcas?: { id: number; nombre: string }[]
}

function getStockStatus(stock: number, stockMinimo: number) {
  if (stock === 0) {
    return {
      color: "bg-red-100 text-red-800 border-red-200",
      text: "Sin stock",
      icon: AlertTriangle,
      textColor: "text-red-600"
    }
  } else if (stock <= stockMinimo) {
    return {
      color: "bg-yellow-100 text-yellow-800 border-yellow-200",
      text: "Stock bajo",
      icon: AlertTriangle,
      textColor: "text-yellow-600"
    }
  } else {
    return {
      color: "bg-green-100 text-green-800 border-green-200",
      text: "En stock",
      icon: Boxes,
      textColor: "text-green-600"
    }
  }
}

export default function RepuestoDetailPage() {
  const { user } = useAuth()
  const params = useParams()
  const router = useRouter()
  const [repuesto, setRepuesto] = useState<Repuesto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [fotoActual, setFotoActual] = useState(0)

  const canEdit = puede(user, 'repuestos.editar')
  const conFotos = !!user?.modulos?.pagina_web
  const repuestoId = params.id as string

  useEffect(() => {
    const fetchRepuesto = async () => {
      if (!repuestoId) return

      setLoading(true)
      setError(null)

      try {
        const response = await fetch(
          `${config.apiUrl}/api_repuestos.php?id=${repuestoId}`,
          {
            headers: {
              'ngrok-skip-browser-warning': 'any'
            }
          }
        )

        const data = await response.json()
        
        if (data.success && data.repuesto) {
          setRepuesto(data.repuesto)
        } else {
          setError(data.message || 'Repuesto no encontrado')
        }
      } catch (err) {
        setError('Error al cargar el repuesto')
        console.error('Error:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchRepuesto()
  }, [repuestoId])

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Cargando detalles del repuesto...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !repuesto) {
    return (
      <div className="container mx-auto py-10">
        <div className="text-center">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto">
            <AlertTriangle className="h-8 w-8 text-red-600 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <Link href="/repuestos">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Volver al inventario
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const stockStatus = getStockStatus(Number(repuesto.stock), Number(repuesto.stock_minimo))
  const StockIcon = stockStatus.icon

  return (
    <div className="container mx-auto py-10 px-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link href="/repuestos">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <Package className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-slate-900">{repuesto.codigo}</h1>
              <p className="text-muted-foreground">Detalles del repuesto</p>
            </div>
          </div>
        </div>

        {/* Botones de acción - solo para admin */}
        {canEdit && (
          <div className="flex gap-2">
            <Link href={`/repuestos/${repuesto.id}/editar`}>
              <Button size="sm">
                <Edit className="h-4 w-4 mr-2" />
                Editar
              </Button>
            </Link>
            <Button variant="destructive" size="sm">
              <Trash2 className="h-4 w-4 mr-2" />
              Eliminar
            </Button>
          </div>
        )}
      </div>

      {/* Información principal */}
      {/* items-start: cada tarjeta ocupa solo su alto (no se estira a la altura de la otra columna) */}
      <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Información básica e historial */}
        <div className="space-y-6 md:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Información General
            </CardTitle>
          </CardHeader>
          <CardContent className={conFotos ? "grid gap-6 sm:grid-cols-[minmax(0,260px)_1fr]" : ""}>
            {conFotos && (
              <div className="space-y-2">
                <div className="aspect-square overflow-hidden rounded-lg border bg-slate-50">
                  {repuesto.imagenes?.length ? (
                    <FotoAdaptable
                      src={repuesto.imagenes[Math.min(fotoActual, repuesto.imagenes.length - 1)]}
                      alt={repuesto.descripcion}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-sm text-muted-foreground">
                      <Package className="h-8 w-8 opacity-40" />
                      Sin foto
                    </div>
                  )}
                </div>
                {(repuesto.imagenes?.length ?? 0) > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {repuesto.imagenes!.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setFotoActual(i)}
                        className={`aspect-square overflow-hidden rounded-md border ${i === fotoActual ? "border-blue-600 ring-1 ring-blue-600" : "hover:border-slate-400"}`}
                      >
                        <FotoAdaptable src={src} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Descripción</label>
              <p className="text-lg font-medium">{repuesto.descripcion}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Código</label>
                <p className="font-mono text-lg">{repuesto.codigo}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Categoría</label>
                <p>{repuesto.categoria}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Estado</label>
                <Badge variant={repuesto.estado === 'activo' ? 'default' : 'secondary'}>
                  {repuesto.estado}
                </Badge>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Ubicación</label>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{repuesto.ubicacion || 'No especificada'}</span>
                </div>
              </div>
            </div>            {repuesto.notas && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Notas</label>
                <p className="text-sm text-muted-foreground">{repuesto.notas}</p>
              </div>
            )}

            {repuesto.Cod_Clientes && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Código Cliente (referencia)</label>
                <p className="font-mono text-sm bg-slate-100 px-2 py-1 rounded inline-block">{repuesto.Cod_Clientes}</p>
              </div>
            )}

            {repuesto.marcas && repuesto.marcas.length > 0 && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Marcas compatibles</label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {repuesto.marcas.map((m) => (
                    <span key={m.id} className="rounded bg-blue-50 px-2 py-0.5 text-sm text-blue-800">{m.nombre}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
          </CardContent>
        </Card>

        {/* Fechas de registro y actualización */}
        {(repuesto.fecha_registro || repuesto.fecha_actualizacion) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Historial
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 text-sm text-muted-foreground sm:grid-cols-2">
                {repuesto.fecha_registro && (
                  <div>
                    <span className="font-medium">Fecha de registro:</span>{' '}
                    {new Date(repuesto.fecha_registro).toLocaleDateString()}
                  </div>
                )}
                {repuesto.fecha_actualizacion && (
                  <div>
                    <span className="font-medium">Última actualización:</span>{' '}
                    {new Date(repuesto.fecha_actualizacion).toLocaleDateString()}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
        </div>

        {/* Stock y precios */}
        <div className="space-y-6">
          {/* Stock */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Boxes className="h-5 w-5" />
                Inventario
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Stock actual</label>
                <div className="flex items-center gap-2 mt-1">
                  <StockIcon className={`h-5 w-5 ${stockStatus.textColor}`} />
                  <span className="text-2xl font-bold">{repuesto.stock}</span>
                </div>
                <Badge className={`mt-2 ${stockStatus.color}`}>
                  {stockStatus.text}
                </Badge>
              </div>

              <Separator />

              <div>
                <label className="text-sm font-medium text-muted-foreground">Stock mínimo</label>
                <p className="text-lg font-medium">{repuesto.stock_minimo}</p>
              </div>
            </CardContent>
          </Card>

          {/* Precios */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Precios
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Precio sin IVA</label>
                <p className="text-xl font-bold text-green-600">
                  ${Number(repuesto.precio).toFixed(2)}
                </p>
              </div>

              <Separator />

              <div>
                <label className="text-sm font-medium text-muted-foreground">Precio con IVA (15%)</label>
                <p className="text-lg font-semibold">
                  ${Number(repuesto.precio_iva).toFixed(2)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Proveedor */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Proveedor
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">{repuesto.proveedor || 'No especificado'}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}