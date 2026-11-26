"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, X } from "lucide-react"
import { apiCatalogos, type OpcionCatalogo } from "@/lib/api"

function ordenar(lista: OpcionCatalogo[]) {
  return [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
}

/** Categorías, proveedores y (si la empresa las usa) marcas, para los formularios de repuestos */
export function useCatalogosRepuesto(conMarcas = false) {
  const [categorias, setCategorias] = useState<OpcionCatalogo[]>([])
  const [proveedores, setProveedores] = useState<OpcionCatalogo[]>([])
  const [marcas, setMarcas] = useState<OpcionCatalogo[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      apiCatalogos.categorias(),
      apiCatalogos.proveedores(),
      conMarcas ? apiCatalogos.marcas() : Promise.resolve([] as OpcionCatalogo[]),
    ])
      .then(([cats, provs, mars]) => {
        setCategorias(cats)
        setProveedores(provs)
        setMarcas(mars)
      })
      .catch(() => setError("No se pudieron cargar las categorías, proveedores y marcas. Recarga la página."))
  }, [conMarcas])

  function agregarProveedor(proveedor: OpcionCatalogo) {
    setProveedores((actuales) => (actuales.some((p) => p.id === proveedor.id) ? actuales : ordenar([...actuales, proveedor])))
  }

  function agregarMarca(marca: OpcionCatalogo) {
    setMarcas((actuales) => (actuales.some((m) => m.id === marca.id) ? actuales : ordenar([...actuales, marca])))
  }

  return { categorias, proveedores, marcas, agregarProveedor, agregarMarca, error }
}

/** Selector de una lista de categorías o proveedores; el valor es el id como texto */
export function CatalogoSelect({
  opciones,
  value,
  onChange,
  placeholder,
  invalido,
}: {
  opciones: OpcionCatalogo[]
  value: string
  onChange: (id: string) => void
  placeholder: string
  invalido?: boolean
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={invalido ? "border-red-500" : ""}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {opciones.map((opcion) => (
          <SelectItem key={opcion.id} value={String(opcion.id)}>
            {opcion.nombre}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Marcas de camión con casillas: un repuesto puede servir para varias */
export function MarcasSelector({
  marcas,
  seleccionadas,
  onChange,
}: {
  marcas: OpcionCatalogo[]
  seleccionadas: number[]
  onChange: (ids: number[]) => void
}) {
  if (marcas.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no hay marcas registradas.</p>
  }
  return (
    <div className="flex flex-wrap gap-2 rounded-md border p-3">
      {marcas.map((marca) => {
        const activa = seleccionadas.includes(marca.id)
        return (
          <label
            key={marca.id}
            className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors ${
              activa ? "border-blue-500 bg-blue-50 font-medium text-blue-900" : "border-slate-200 text-slate-600 hover:border-blue-300"
            }`}
          >
            <input
              type="checkbox"
              checked={activa}
              onChange={() => onChange(activa ? seleccionadas.filter((id) => id !== marca.id) : [...seleccionadas, marca.id])}
              className="h-3.5 w-3.5"
            />
            {marca.nombre}
          </label>
        )
      })}
    </div>
  )
}

/** Formulario corto para registrar un elemento que todavía no está en la lista */
function NuevoElemento({
  textoBoton,
  placeholder,
  crear,
  onCreado,
}: {
  textoBoton: string
  placeholder: string
  crear: (nombre: string) => Promise<OpcionCatalogo>
  onCreado: (elemento: OpcionCatalogo) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar() {
    if (!nombre.trim()) return
    setGuardando(true)
    setError(null)
    try {
      const elemento = await crear(nombre)
      onCreado({ id: elemento.id, nombre: elemento.nombre })
      setNombre("")
      setAbierto(false)
    } catch {
      setError("No se pudo registrar")
    } finally {
      setGuardando(false)
    }
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
      >
        <Plus className="h-3 w-3" />
        {textoBoton}
      </button>
    )
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input
          autoFocus
          placeholder={placeholder}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              guardar()
            }
          }}
        />
        <Button type="button" onClick={guardar} disabled={guardando || !nombre.trim()}>
          {guardando ? "Guardando..." : "Agregar"}
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={() => setAbierto(false)} aria-label="Cancelar">
          <X className="h-4 w-4" />
        </Button>
      </div>
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
    </div>
  )
}

export function NuevoProveedor({ onCreado }: { onCreado: (proveedor: OpcionCatalogo) => void }) {
  return (
    <NuevoElemento
      textoBoton="¿No está en la lista? Agregar proveedor"
      placeholder="Nombre del proveedor"
      crear={apiCatalogos.crearProveedor}
      onCreado={onCreado}
    />
  )
}

export function NuevaMarca({ onCreado }: { onCreado: (marca: OpcionCatalogo) => void }) {
  return (
    <NuevoElemento
      textoBoton="¿No está la marca? Agregar marca"
      placeholder="Nombre de la marca (ej.: Sinotruk)"
      crear={apiCatalogos.crearMarca}
      onCreado={onCreado}
    />
  )
}
