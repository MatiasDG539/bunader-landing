"use client"

import { useEffect, useState } from "react"
import Image, { type ImageProps } from "next/image"

const FALLBACK_SRC = "/placeholder.svg"

function isRemote(src: ImageProps["src"]): boolean {
    return typeof src === "string" && /^https?:\/\//i.test(src)
}

/**
 * Imagen para fotos que vienen de GVAmax (propiedades y emprendimientos).
 *
 * - Las imágenes remotas se cargan directo desde GVAmax (`unoptimized`), sin
 *   pasar por el optimizador de Vercel: son cientos de fotos y agotaban la cuota
 *   mensual de optimización (Vercel respondía 402 y la foto no se veía). Así el
 *   navegador muestra cualquier formato que entregue GVAmax (JPEG, PNG, WebP...).
 * - Si una foto no carga, se muestra el placeholder en lugar del texto alternativo.
 */
export function RemoteImage({ src, unoptimized, onError, alt, ...props }: ImageProps) {
    const [currentSrc, setCurrentSrc] = useState(src)

    useEffect(() => {
        setCurrentSrc(src)
    }, [src])

    return (
        <Image
            {...props}
            alt={alt}
            src={currentSrc || FALLBACK_SRC}
            unoptimized={unoptimized ?? isRemote(currentSrc)}
            onError={(event) => {
                if (currentSrc !== FALLBACK_SRC) setCurrentSrc(FALLBACK_SRC)
                onError?.(event)
            }}
        />
    )
}
