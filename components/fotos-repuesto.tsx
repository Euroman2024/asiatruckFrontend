"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { ImagePlus, Star, X } from "lucide-react"

const MAX_FOTOS = 8
const LADO_MAXIMO = 1600 // px: suficiente para la web y liviano para guardar

/** Reduce la imagen en el navegador (máx. 1600 px, JPEG) para que pese poco al guardarla */
function reducirImagen(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onerror = () => reject(lector.error)
    lector.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("No es una imagen válida"))
      img.onload = () => {
        const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height))
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(img.width * escala)
        canvas.height = Math.round(img.height * escala)
        const ctx = canvas.getContext("2d")
        if (!ctx) return reject(new Error("No se pudo procesar la imagen"))
        ctx.fillStyle = "#ffffff" // fondo blanco para PNG con transparencia
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL("image/jpeg", 0.82))
      }
      img.src = lector.result as string
    }
    lector.readAsDataURL(archivo)
  })
}

/** Fotos del repuesto. La primera es la principal (la que se ve en el catálogo de la página web). */
export function FotosRepuesto({ fotos, onChange }: { fotos: string[]; onChange: (fotos: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [procesando, setProcesando] = useState(false)

  async function agregar(archivos: FileList | null) {
    if (!archivos?.length) return
    setError(null)
    const disponibles = MAX_FOTOS - fotos.length
    if (disponibles <= 0) {
      setError(`Máximo ${MAX_FOTOS} fotos por repuesto`)
      return
    }
    setProcesando(true)
    try {
      const nuevas = await Promise.all(Array.from(archivos).slice(0, disponibles).map(reducirImagen))
      onChange([...fotos, ...nuevas])
      if (archivos.length > disponibles) setError(`Solo se agregaron ${disponibles}: máximo ${MAX_FOTOS} fotos`)
    } catch {
      setError("Alguno de los archivos no es una imagen válida")
    } finally {
      setProcesando(false)
      if (input.current) input.current.value = ""
    }
  }

  function hacerPrincipal(i: number) {
    onChange([fotos[i], ...fotos.filter((_, j) => j !== i)])
  }

  return (
    <div className="space-y-3">
      {fotos.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {fotos.map((src, i) => (
            <div key={i} className="group relative aspect-square overflow-hidden rounded-md border bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 ? (
                <span className="absolute left-1 top-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Principal</span>
              ) : (
                <button
                  type="button"
                  onClick={() => hacerPrincipal(i)}
                  title="Usar como foto principal"
                  className="absolute left-1 top-1 hidden rounded bg-white/90 p-1 text-slate-700 shadow group-hover:block"
                >
                  <Star className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange(fotos.filter((_, j) => j !== i))}
                title="Quitar foto"
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => agregar(e.target.files)} />
      <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={procesando || fotos.length >= MAX_FOTOS}>
        <ImagePlus className="mr-2 h-4 w-4" />
        {procesando ? "Procesando..." : fotos.length ? "Agregar más fotos" : "Agregar fotos"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Hasta {MAX_FOTOS} fotos. La primera es la principal en la página web; pasa el mouse sobre otra y toca ★ para cambiarla.
      </p>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  )
}
