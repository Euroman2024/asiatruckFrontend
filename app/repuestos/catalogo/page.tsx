"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Pencil, Plus, Tags, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import {
  apiCatalogos,
  mensajeDeError,
  type ConSincronizacionWeb,
  type ItemCatalogo,
  type TipoCatalogo,
} from "@/lib/api"

const TEXTOS: Record<TipoCatalogo, { titulo: string; singular: string; descripcion: string; placeholder: string }> = {
  categorias: {
    titulo: "Categorías",
    singular: "categoría",
    descripcion: "Agrupan los repuestos (Frenos, Motor, Filtros…).",
    placeholder: "Nueva categoría",
  },
  marcas: {
    titulo: "Marcas",
    singular: "marca",
    descripcion: "Marcas de camión a las que sirve cada repuesto.",
    placeholder: "Nueva marca",
  },
}

/**
 * Categorías y marcas: crear, renombrar, desactivar y reactivar.
 * Con la página web conectada, cada cambio se envía también allá.
 */
export default function CatalogoPage() {
  const { user } = useAuth()
  const conMarcas = Boolean(user?.modulos?.marcas)
  const conWeb = Boolean(user?.modulos?.pagina_web)

  return (
    <div className="container py-10">
      <div className="mb-6 flex items-center gap-2">
        <Tags className="h-8 w-8" />
        <div>
          <h1 className="text-3xl font-bold">Categorías y marcas</h1>
          <p className="text-muted-foreground">
            {conWeb
              ? "Los cambios que hagas aquí se reflejan también en la página web."
              : "Organiza el catálogo de repuestos."}
          </p>
        </div>
      </div>

      <div className="mb-6">
        <Link href="/repuestos">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a repuestos
          </Button>
        </Link>
      </div>

      <div className={conMarcas ? "grid gap-6 lg:grid-cols-2" : "max-w-2xl"}>
        <ListaCatalogo tipo="categorias" puedeEditar={puede(user, "catalogo.editar")} />
        {conMarcas && <ListaCatalogo tipo="marcas" puedeEditar={puede(user, "catalogo.editar")} />}
      </div>
    </div>
  )
}

function ListaCatalogo({ tipo, puedeEditar }: { tipo: TipoCatalogo; puedeEditar: boolean }) {
  const textos = TEXTOS[tipo]
  const { toast } = useToast()
  const [items, setItems] = useState<ItemCatalogo[] | null>(null)
  const [nuevo, setNuevo] = useState("")
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setItems(await apiCatalogos.listarTodas(tipo))
    } catch (e) {
      toast({ title: `No se pudieron cargar las ${textos.titulo.toLowerCase()}`, description: mensajeDeError(e, ""), variant: "destructive" })
      setItems([])
    }
  }, [tipo, textos.titulo, toast])

  useEffect(() => {
    cargar()
  }, [cargar])

  /** Avisa si el cambio quedó aquí pero la página web no respondió */
  function avisarWeb(respuesta: ConSincronizacionWeb, hecho: string) {
    const sync = respuesta.sincronizacion_web
    if (sync && !sync.ok) {
      toast({
        title: `${hecho}, pero la página web no se actualizó`,
        description: `${sync.error ?? "Sin respuesta"}. Usa "Enviar todo a la web" en Inventario cuando la página esté disponible.`,
      })
    } else {
      toast({ title: hecho })
    }
  }

  async function ejecutar(accion: () => Promise<ConSincronizacionWeb>, hecho: string) {
    setOcupado(true)
    try {
      avisarWeb(await accion(), hecho)
      await cargar()
      return true
    } catch (e) {
      toast({ title: "No se pudo guardar", description: mensajeDeError(e, "Inténtalo de nuevo"), variant: "destructive" })
      return false
    } finally {
      setOcupado(false)
    }
  }

  async function crear(e: FormEvent) {
    e.preventDefault()
    const nombre = nuevo.trim()
    if (!nombre) return
    if (await ejecutar(() => apiCatalogos.crear(tipo, nombre), `${capitalizar(textos.singular)} "${nombre}" guardada`)) {
      setNuevo("")
    }
  }

  async function guardarNombre() {
    if (!editando) return
    const nombre = editando.nombre.trim()
    const actual = items?.find((i) => i.id === editando.id)
    if (!nombre || nombre === actual?.nombre) {
      setEditando(null)
      return
    }
    if (await ejecutar(() => apiCatalogos.actualizar(tipo, editando.id, { nombre }), `Renombrada a "${nombre}"`)) {
      setEditando(null)
    }
  }

  function cambiarEstado(item: ItemCatalogo) {
    const estado = item.estado === "activo" ? "inactivo" : "activo"
    ejecutar(
      () => apiCatalogos.actualizar(tipo, item.id, { estado }),
      `"${item.nombre}" ${estado === "activo" ? "reactivada" : "desactivada"}`,
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{textos.titulo}</CardTitle>
        <CardDescription>{textos.descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {puedeEditar && (
          <form onSubmit={crear} className="flex gap-2">
            <Input
              value={nuevo}
              onChange={(e) => setNuevo(e.target.value)}
              placeholder={textos.placeholder}
              maxLength={100}
              disabled={ocupado}
            />
            <Button type="submit" disabled={ocupado || !nuevo.trim()}>
              <Plus className="mr-1 h-4 w-4" />
              Agregar
            </Button>
          </form>
        )}

        {!items ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay {textos.titulo.toLowerCase()}.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {items.map((item) => {
              const enEdicion = editando?.id === item.id
              const inactiva = item.estado === "inactivo"
              return (
                <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                  {enEdicion ? (
                    <form
                      className="flex flex-1 gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        guardarNombre()
                      }}
                    >
                      <Input
                        autoFocus
                        value={editando.nombre}
                        maxLength={100}
                        onChange={(e) => setEditando({ id: item.id, nombre: e.target.value })}
                        onKeyDown={(e) => e.key === "Escape" && setEditando(null)}
                        disabled={ocupado}
                      />
                      <Button type="submit" size="icon" disabled={ocupado} aria-label="Guardar nombre">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" onClick={() => setEditando(null)} aria-label="Cancelar">
                        <X className="h-4 w-4" />
                      </Button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className={inactiva ? "truncate text-muted-foreground line-through" : "truncate font-medium"}>
                          {item.nombre}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.repuestos === 1 ? "1 repuesto activo" : `${item.repuestos} repuestos activos`}
                        </p>
                      </div>
                      {inactiva && <Badge variant="secondary">Inactiva</Badge>}
                      {puedeEditar && (
                        <div className="flex shrink-0 gap-1">
                          {!inactiva && (
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={ocupado}
                              onClick={() => setEditando({ id: item.id, nombre: item.nombre })}
                              aria-label={`Renombrar ${item.nombre}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={ocupado || (!inactiva && item.repuestos > 0)}
                            title={
                              !inactiva && item.repuestos > 0
                                ? `La usan ${item.repuestos} repuestos activos: cámbialos primero`
                                : undefined
                            }
                            onClick={() => cambiarEstado(item)}
                          >
                            {inactiva ? "Reactivar" : "Desactivar"}
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
