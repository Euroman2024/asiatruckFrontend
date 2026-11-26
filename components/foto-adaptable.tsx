"use client"

import { useEffect, useRef, useState } from "react"

// Por debajo de este tamaño (lado mayor, en px) la foto se vería borrosa si se estira al recuadro
const LADO_MINIMO = 400
// Una foto pequeña se agranda como máximo 3 veces: más que eso ya se pixela
const AUMENTO_MAXIMO = 3

/**
 * Foto que se adapta a su calidad: las grandes llenan el recuadro y las pequeñas
 * (p. ej. miniaturas de un Excel) se muestran centradas sin estirarse.
 * Es el mismo criterio que usa la página web.
 */
export function FotoAdaptable({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null)
  const [tamano, setTamano] = useState<{ ancho: number; alto: number } | null>(null)

  function medir() {
    const img = ref.current
    if (img && img.naturalWidth > 0) setTamano({ ancho: img.naturalWidth, alto: img.naturalHeight })
  }

  useEffect(() => {
    setTamano(null)
    if (ref.current?.complete) medir()
  }, [src])

  if (tamano && Math.max(tamano.ancho, tamano.alto) < LADO_MINIMO) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={ref}
          src={src}
          alt={alt}
          onLoad={medir}
          style={{ width: tamano.ancho * AUMENTO_MAXIMO, height: tamano.alto * AUMENTO_MAXIMO }}
          className="max-h-[70%] max-w-[70%] object-contain"
        />
      </div>
    )
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} onLoad={medir} className={className} />
}
