"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { RemoteImage } from "@/components/ui/remote-image"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Bath, Grid3X3, MapPin, Home, Calendar, Building, Box, Share2, MessageCircle } from "lucide-react"
import { SiteHeaderDark } from "@/components/ui/header-dark"
import { SiteFooter } from "@/components/ui/footer"
import { Button } from "@/components/ui/button"
import PropertyMap from "@/components/ui/property-map"
import { PropertyConsultForm } from "@/components/forms/property-consult-form"
import { ContactMethodModal } from "@/components/forms/contact-method-modal"
import { Video360Modal } from "@/components/ui/video360-modal"
import { toast } from "sonner"

import { getPropertyById } from "@/actions/gvamaxApi"
import type { Property } from "@/lib/properties/types"

interface ExtendedProperty extends Property {
    tags?: Array<{
        id: number;
        name: string;
        type: number;
    }>;
    property_condition?: string;
    situation?: string;
    expenses?: number;
    toilet_amount?: number;
    roofed_surface?: string;
    semiroofed_surface?: string;
    unroofed_surface?: string;
    rich_description?: string;
    producer?: {
        name?: string;
        phone?: string;
        cellphone?: string;
        email?: string;
        picture?: string;
    };
    reference_code?: string;
}

export default function PropertyPage() {
    const { id } = useParams()
    const [property, setProperty] = useState<ExtendedProperty | null>(null)
    const [loading, setLoading] = useState(true)
    const [activeImageIndex, setActiveImageIndex] = useState(0)
    const [isImageModalOpen, setIsImageModalOpen] = useState(false)
    const [isContactMethodModalOpen, setIsContactMethodModalOpen] = useState(false)
    const [isConsultModalOpen, setIsConsultModalOpen] = useState(false)
    const [isVideo360ModalOpen, setIsVideo360ModalOpen] = useState(false)

    useEffect(() => {
        const fetchProperty = async () => {
            try {
                setLoading(true)
                const propertyId = Array.isArray(id) ? parseInt(id[0]) : parseInt(id as string)
                const data = await getPropertyById(propertyId)
                setProperty(data)
            } catch (error) {
                console.error("Error fetching property details:", error)
            } finally {
                setLoading(false)
            }
        }

        if (id) {
            fetchProperty()
        }
    }, [id])

    // Detectar si hay un video 360 y mostrar el modal automáticamente
    useEffect(() => {
        if (property && property.videos && property.videos.length > 0) {
            // Buscar videos de Matterport (provider: "matterport" o provider_id: 3)
            const video360 = property.videos.find(
                video => video.provider === "matterport" || video.provider_id === 3
            )
            
            if (video360 && !isVideo360ModalOpen) {
                // Verificar si el usuario ya cerró este modal antes
                const storageKey = `video360_closed_${property.id}_${video360.id}`
                const wasClosed = typeof window !== 'undefined' && localStorage.getItem(storageKey) === 'true'
                
                if (!wasClosed) {
                    // Mostrar el modal después de un pequeño delay para mejor UX
                    const timer = setTimeout(() => {
                        setIsVideo360ModalOpen(true)
                    }, 1000)
                    
                    return () => clearTimeout(timer)
                }
            }
        }
    }, [property, isVideo360ModalOpen])

    // Función para manejar el cierre del modal y guardar en localStorage
    const handleCloseVideo360Modal = () => {
        if (property && property.videos) {
            const video360 = property.videos.find(
                video => video.provider === "matterport" || video.provider_id === 3
            )
            
            if (video360 && typeof window !== 'undefined') {
                const storageKey = `video360_closed_${property.id}_${video360.id}`
                localStorage.setItem(storageKey, 'true')
            }
        }
        setIsVideo360ModalOpen(false)
    }

    const changeImage = (direction: 'next' | 'prev') => {
        if (!property || !property.images || property.images.length <= 1) return

        setActiveImageIndex(prevIndex => {
            if (direction === 'next') {
                return (prevIndex + 1) % property.images.length
            } else {
                return (prevIndex - 1 + property.images.length) % property.images.length
            }
        })
    }

    const openImageModal = () => {
        setIsImageModalOpen(true)
    }

    const closeImageModal = () => {
        setIsImageModalOpen(false)
    }

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            closeImageModal()
        }
    }, [])

    useEffect(() => {
        if (isImageModalOpen) {
            document.addEventListener('keydown', handleKeyDown)
            document.body.style.overflow = 'hidden'
        } else {
            document.removeEventListener('keydown', handleKeyDown)
            document.body.style.overflow = 'unset'
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown)
            document.body.style.overflow = 'unset'
        }
    }, [isImageModalOpen, handleKeyDown])

    if (loading) {
        return (
            <div className="flex min-h-screen flex-col bg-gray-50">
                <SiteHeaderDark />
                <main className="flex-1 py-12">
                    <div className="container mx-auto px-4 flex justify-center items-center h-[50vh]">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
                    </div>
                </main>
                <SiteFooter />
            </div>
        )
    }

    if (!property) {
        return (
            <div className="flex min-h-screen flex-col bg-gray-50">
                <SiteHeaderDark />
                <main className="flex-1 py-12">
                    <div className="container mx-auto px-4 text-center py-20">
                        <h1 className="text-3xl font-bold mb-4">Propiedad no encontrada</h1>
                        <p className="text-gray-600 mb-8">La propiedad que estás buscando no está disponible o no existe.</p>
                        <Button onClick={() => window.history.back()}>Volver atrás</Button>
                    </div>
                </main>
                <SiteFooter />
            </div>
        )
    }

    const normalizedOperationType = property.operation_type?.toLowerCase()
    const isSale = normalizedOperationType === "venta" || normalizedOperationType === "sale"
    const operationLabel = isSale ? "Venta" : "Alquiler"
    const operationHref = isSale ? "/propiedades/venta" : "/propiedades/alquiler"
    const propertyType = isSale ? "En Venta" : "En Alquiler"
    const formattedPrice = property.price || "Consultar precio"
    // Valor que esperan los formularios de consulta y el mail ("venta" | "alquiler")
    const consultOperation = isSale ? "venta" : "alquiler"
    const producer = property.producer
    const producerName = producer?.name?.trim() || "Asesor inmobiliario"
    // GVAmax no provee foto del asesor: si no hay foto se muestran las iniciales
    const producerPicture = producer?.picture
    const producerInitials = producerName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word[0]?.toUpperCase())
        .join("")
    const producerPhone = (producer?.cellphone || producer?.phone || "").replace(/\D/g, "")
    const propertyPath = `/propiedades/${property.id}`
    const propertyLink = typeof window !== "undefined"
        ? `${window.location.origin}${propertyPath}`
        : propertyPath
    const producerWhatsappUrl = producerPhone
        ? `https://wa.me/${producerPhone}?text=${encodeURIComponent(`Hola ${producerName}, me interesa esta propiedad: ${propertyLink}`)}`
        : null
    
    // Obtener video 360 si existe
    const video360 = property.videos?.find(
        video => video.provider === "matterport" || video.provider_id === 3
    )
    const youtubeVideo = property.videos?.find(video => video.provider === "youtube")

    // Función para abrir el modal de video 360
    const handleOpenVideo360 = () => {
        setIsVideo360ModalOpen(true)
    }

    const handleShareProperty = async () => {
        if (!property) return

        const shareUrl = `${window.location.origin}/propiedades/${property.id}`
        const shareData = {
            title: property.title,
            text: `${property.title} - ${formattedPrice}`,
            url: shareUrl,
        }

        try {
            if (navigator.share) {
                await navigator.share(shareData)
                toast.success('Propiedad compartida correctamente')
                return
            }

            await navigator.clipboard.writeText(shareUrl)
            toast.success('Enlace copiado al portapapeles')
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') return
            toast.error('No se pudo compartir la propiedad')
            console.error("Error sharing property:", error)
        }
    }

    return (

        <div className="flex min-h-screen flex-col bg-gray-50">

            <SiteHeaderDark />

            <main className="flex-1 py-8 mx-auto max-w-7xl mt-20">
                <div className="container mx-auto px-4">

                    <div className="mb-6 flex items-center text-sm text-gray-500">
                        <Link href="/" className="hover:text-red-600">Inicio</Link>
                        <span className="mx-2">/</span>
                        <Link href="/propiedades" className="hover:text-red-600">Propiedades</Link>
                        <span className="mx-2">/</span>
                        <Link href={operationHref} className="hover:text-red-600">{operationLabel}</Link>
                        <span className="mx-2">/</span>
                        <span className="text-gray-900 font-medium">{property.title}</span>
                    </div>

                    <div className="mb-8">
                        <h1 className="text-3xl md:text-4xl font-bold mb-2">{property.title}</h1>
                        <div className="flex items-center text-gray-600">
                            <MapPin className="h-5 w-5 mr-1" />
                            <span>{property.full_location || property.address}</span>
                        </div>
                    </div>

                    <div className="relative mb-8 rounded-xl overflow-hidden shadow-lg">
                        <div className="relative aspect-video w-full bg-white">
                            {property.images && property.images.length > 0 ? (
                                <>
                                    <RemoteImage
                                        src={property.images[activeImageIndex]?.image || "/placeholder.svg"}
                                        alt={`${property.title} - imagen ${activeImageIndex + 1}`}
                                        fill
                                        className="object-contain cursor-pointer transition-transform hover:scale-[1.01]"
                                        onClick={openImageModal}
                                    />
                                    {property.images.length > 1 && (
                                        <>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/80 hover:bg-white"
                                                onClick={() => changeImage('prev')}
                                            >
                                                <ChevronLeft className="h-6 w-6" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/80 hover:bg-white"
                                                onClick={() => changeImage('next')}
                                            >
                                                <ChevronRight className="h-6 w-6" />
                                            </Button>
                                            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                                                {property.images.map((_, index) => (
                                                    <button
                                                        key={index}
                                                        className={`h-2.5 w-2.5 rounded-full transition-colors ${
                                                            index === activeImageIndex ? "bg-white" : "bg-white/50"
                                                        }`}
                                                        onClick={() => setActiveImageIndex(index)}
                                                    />
                                                ))}
                                            </div>
                                        </>
                                    )}
                                    {/* Badge de Tour 360 */}
                                    {video360 && (
                                        <Button
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                handleOpenVideo360()
                                            }}
                                            className="absolute top-4 right-4 bg-red-600 hover:bg-red-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2 px-4 py-2 rounded-full z-10"
                                        >
                                            <Box className="h-4 w-4" />
                                            <span className="text-sm font-semibold">Tour 360°</span>
                                        </Button>
                                    )}
                                </>
                            ) : (
                                <RemoteImage
                                    src="/placeholder.svg"
                                    alt={property.title}
                                    fill
                                    className="object-contain"
                                />
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    
                        <div className="lg:col-span-2">
                            <div className="bg-white rounded-xl shadow-md p-6 mb-6">
                            
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8 text-center">
                                    {property.total_surface !== undefined && property.total_surface > 0 && (
                                        <div className="flex flex-col items-center p-4">
                                            <Grid3X3 className="h-8 w-8 text-gray-600 mb-2" />
                                            <span className="text-lg font-bold text-gray-900">{property.total_surface} m²</span>
                                            <span className="text-sm text-gray-500">construido</span>
                                        </div>
                                    )}
                                    {property.bedrooms !== undefined && property.bedrooms > 0 && (
                                        <div className="flex flex-col items-center p-4">
                                            <Home className="h-8 w-8 text-gray-600 mb-2" />
                                            <span className="text-lg font-bold text-gray-900">{property.bedrooms}</span>
                                            <span className="text-sm text-gray-500">dormitorio{property.bedrooms > 1 ? 's' : ''}</span>
                                        </div>
                                    )}
                                    {property.bathrooms !== undefined && property.bathrooms > 0 && (
                                        <div className="flex flex-col items-center p-4">
                                            <Bath className="h-8 w-8 text-gray-600 mb-2" />
                                            <span className="text-lg font-bold text-gray-900">{property.bathrooms}</span>
                                            <span className="text-sm text-gray-500">baño{property.bathrooms > 1 ? 's' : ''}</span>
                                        </div>
                                    )}
                                    {property.age !== undefined && (
                                        <div className="flex flex-col items-center p-4">
                                            <Calendar className="h-8 w-8 text-gray-600 mb-2" />
                                            <span className="text-lg font-bold text-gray-900">
                                                {property.age === 0 ? "A estrenar" : `${property.age} años`}
                                            </span>
                                            <span className="text-sm text-gray-500">antigüedad</span>
                                        </div>
                                    )}
                                    {property.disposition && property.disposition.trim() !== '' && (
                                        <div className="flex flex-col items-center p-4">
                                            <Building className="h-8 w-8 text-gray-600 mb-2" />
                                            <span className="text-lg font-bold text-gray-900">{property.disposition}</span>
                                            <span className="text-sm text-gray-500">orientación</span>
                                        </div>
                                    )}
                                </div>

                                {/* Información general */}
                                {((property.bedrooms !== undefined && property.bedrooms > 0) ||
                                  (property.age !== undefined) ||
                                  (property.bathrooms !== undefined && property.bathrooms > 0) ||
                                  (property.rooms !== undefined && property.rooms > 0) ||
                                  (property.disposition && property.disposition.trim() !== '') ||
                                  (property.property_condition && property.property_condition.trim() !== '') ||
                                  (property.situation && property.situation.trim() !== '') ||
                                  (property.expenses !== undefined && property.expenses > 0) ||
                                  (property.toilet_amount !== undefined && property.toilet_amount > 0) ||
                                  (property.parking_lot_amount !== undefined && property.parking_lot_amount > 0)) && (
                                    <div className="mb-8">
                                        <h2 className="text-2xl font-bold mb-6">Información general</h2>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                                            {property.bedrooms !== undefined && property.bedrooms > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Dormitorio:</span>
                                                    <span className="font-medium">{property.bedrooms}</span>
                                                </div>
                                            )}
                                            {property.age !== undefined && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Antigüedad:</span>
                                                    <span className="font-medium">
                                                        {property.age === 0 ? "A estrenar" : `${property.age} años`}
                                                    </span>
                                                </div>
                                            )}
                                            {property.bathrooms !== undefined && property.bathrooms > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Baño:</span>
                                                    <span className="font-medium">{property.bathrooms}</span>
                                                </div>
                                            )}
                                            {property.rooms !== undefined && property.rooms > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Ambientes:</span>
                                                    <span className="font-medium">{property.rooms}</span>
                                                </div>
                                            )}
                                            {property.disposition && property.disposition.trim() !== '' && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Orientación:</span>
                                                    <span className="font-medium">{property.disposition}</span>
                                                </div>
                                            )}
                                            {property.property_condition && property.property_condition.trim() !== '' && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Condición:</span>
                                                    <span className="font-medium">{property.property_condition}</span>
                                                </div>
                                            )}
                                            {property.situation && property.situation.trim() !== '' && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Situación:</span>
                                                    <span className="font-medium">{property.situation}</span>
                                                </div>
                                            )}
                                            {property.expenses !== undefined && property.expenses > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Expensas:</span>
                                                    <span className="font-medium">${property.expenses.toLocaleString()}</span>
                                                </div>
                                            )}
                                            {property.toilet_amount !== undefined && property.toilet_amount > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Toilettes:</span>
                                                    <span className="font-medium">{property.toilet_amount}</span>
                                                </div>
                                            )}
                                            {property.parking_lot_amount !== undefined && property.parking_lot_amount > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Cocheras:</span>
                                                    <span className="font-medium">{property.parking_lot_amount}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Dormitorios */}
                                {property.tags && property.tags.filter((tag) => tag.type === 2).length > 0 && (
                                    <div className="mb-8">
                                        <h2 className="text-2xl font-bold mb-6">Dormitorios</h2>
                                        <div className="flex flex-wrap gap-2">
                                            {property.tags
                                                .filter((tag) => tag.type === 2)
                                                .map((tag) => (
                                                    <span
                                                        key={tag.id}
                                                        className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-green-100 text-green-800"
                                                    >
                                                        ✓ {tag.name}
                                                    </span>
                                                ))}
                                        </div>
                                    </div>
                                )}

                                {/* Adicionales */}
                                {property.tags && property.tags.filter((tag) => tag.type === 3).length > 0 && (
                                    <div className="mb-8">
                                        <h2 className="text-2xl font-bold mb-6">Adicionales</h2>
                                        <div className="flex flex-wrap gap-2">
                                            {property.tags
                                                .filter((tag) => tag.type === 3)
                                                .map((tag) => (
                                                    <span
                                                        key={tag.id}
                                                        className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                                                    >
                                                        ✓ {tag.name}
                                                    </span>
                                                ))}
                                        </div>
                                    </div>
                                )}

                                {/* Superficies y medidas */}
                                {((property.total_surface !== undefined && property.total_surface > 0) ||
                                  (property.land_surface !== undefined && property.land_surface > 0) ||
                                  (property.front_meters !== undefined && property.front_meters > 0) ||
                                  (property.depth_meters !== undefined && property.depth_meters > 0) ||
                                  (property.roofed_surface && parseFloat(property.roofed_surface) > 0) ||
                                  (property.semiroofed_surface && parseFloat(property.semiroofed_surface) > 0) ||
                                  (property.unroofed_surface && parseFloat(property.unroofed_surface) > 0)) && (
                                    <div className="mb-8">
                                        <h2 className="text-2xl font-bold mb-6">Superficies y medidas</h2>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                                            {property.total_surface !== undefined && property.total_surface > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Total construido:</span>
                                                    <span className="font-medium">{property.total_surface} m²</span>
                                                </div>
                                            )}
                                            {property.land_surface !== undefined && property.land_surface > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Superficie del terreno:</span>
                                                    <span className="font-medium">{property.land_surface} m²</span>
                                                </div>
                                            )}
                                            {property.front_meters !== undefined && property.front_meters > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Frente:</span>
                                                    <span className="font-medium">{property.front_meters} m</span>
                                                </div>
                                            )}
                                            {property.depth_meters !== undefined && property.depth_meters > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Fondo:</span>
                                                    <span className="font-medium">{property.depth_meters} m</span>
                                                </div>
                                            )}
                                            {property.roofed_surface && parseFloat(property.roofed_surface) > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Superficie techada:</span>
                                                    <span className="font-medium">{property.roofed_surface} m²</span>
                                                </div>
                                            )}
                                            {property.semiroofed_surface && parseFloat(property.semiroofed_surface) > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Superficie semi-techada:</span>
                                                    <span className="font-medium">{property.semiroofed_surface} m²</span>
                                                </div>
                                            )}
                                            {property.unroofed_surface && parseFloat(property.unroofed_surface) > 0 && (
                                                <div className="flex justify-between">
                                                    <span className="text-gray-600">Superficie descubierta:</span>
                                                    <span className="font-medium">{property.unroofed_surface} m²</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                <div className="mt-8">
                                    <h2 className="text-2xl font-bold mb-4">Descripción</h2>
                                    <div className="text-gray-700 leading-relaxed">
                                        {property.rich_description ? (
                                            <div 
                                                dangerouslySetInnerHTML={{ 
                                                    __html: property.rich_description
                                                        .replace(/<br\s*\/?>/gi, '<br />')
                                                        .replace(/<p><br \/><\/p>/gi, '<br />')
                                                }} 
                                            />
                                        ) : property.description_only ? (
                                            property.description_only
                                                .split(/\n\s*\n/)
                                                .filter(paragraph => paragraph.trim())
                                                .map((paragraph, index) => (
                                                    <p key={index} className="mb-4 last:mb-0">
                                                        {paragraph.trim()}
                                                    </p>
                                                ))
                                        ) : (
                                            'No hay descripción disponible'
                                        )}
                                    </div>

                                    {youtubeVideo && (
                                        <div className="mt-8">
                                            <h2 className="text-2xl font-bold mb-4">Video</h2>
                                            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                                                <iframe
                                                    src={youtubeVideo.player_url}
                                                    title={`${property.title} - video`}
                                                    className="absolute inset-0 h-full w-full border-0"
                                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                                    allowFullScreen
                                                    loading="lazy"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Información del agente */}
                                    {/* {property.producer && (
                                        <div className="mt-8 p-6 bg-gray-50 rounded-lg">
                                            <h3 className="text-lg font-bold mb-4">Información del agente</h3>
                                            <div className="flex items-start space-x-4">
                                                <div className="flex-1">
                                                    <h4 className="font-semibold text-gray-900">{property.producer.name}</h4>
                                                    <div className="space-y-1 text-sm">
                                                        {property.producer.email && (
                                                            <p className="text-gray-600">
                                                                <span className="font-medium">Email:</span> {property.producer.email}
                                                            </p>
                                                        )}
                                                        {property.producer.phone && (
                                                            <p className="text-gray-600">
                                                                <span className="font-medium">Teléfono:</span> {property.producer.phone}
                                                            </p>
                                                        )}
                                                        {property.producer.cellphone && (
                                                            <p className="text-gray-600">
                                                                <span className="font-medium">Celular:</span> {property.producer.cellphone}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )} */}
                                </div>

                            </div>

                            {/* Sección del Mapa */}
                            <div className="bg-white rounded-xl shadow-md p-6 mb-6">
                                <h2 className="text-2xl font-bold mb-4">Ubicación</h2>
                                <PropertyMap
                                    address={property.full_location || property.address || "Buenos Aires, Argentina"}
                                    title={property.title}
                                    className="aspect-video w-full"
                                    geoLat={property.geo_lat}
                                    geoLong={property.geo_long}
                                />
                            </div>
                        </div>

                        <div className="lg:col-span-1">
                            <div className="bg-white rounded-xl shadow-md p-6 sticky top-24 mb-6">
                                <h2 className="text-2xl font-bold mb-4">
                                    {formattedPrice}
                                </h2>
                                <p className="text-gray-500 mb-6">
                                    {propertyType} - Ref: #{property.id}
                                </p>
                                <div className="space-y-4">
                                    <div className="mb-4">
                                        <Button 
                                            className="w-full bg-red-600 hover:bg-red-700"
                                            onClick={() => setIsContactMethodModalOpen(true)}
                                        >
                                            Realizar consulta
                                        </Button>
                                    </div>
                                    <Button
                                        variant="outline"
                                        className="w-full border-2 border-gray-200 hover:bg-red-50 hover:text-red-600 flex items-center justify-center gap-2"
                                        onClick={handleShareProperty}
                                    >
                                        <Share2 className="h-5 w-5" />
                                        <span>Compartir propiedad</span>
                                    </Button>
                                    {producer && (
                                        <div className="rounded-xl border border-gray-200 bg-white p-4">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-gray-200">
                                                    {producerPicture ? (
                                                        <RemoteImage
                                                            src={producerPicture}
                                                            alt={producerName}
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center bg-red-50 text-lg font-semibold text-red-600">
                                                            {producerInitials || "B"}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-base font-semibold text-gray-900 truncate">{producerName}</p>
                                                </div>
                                            </div>
                                            {producerWhatsappUrl ? (
                                                <a
                                                    href={producerWhatsappUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-green-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-700"
                                                >
                                                    <MessageCircle className="h-4 w-4" />
                                                    Contactar por WhatsApp
                                                </a>
                                            ) : (
                                                <p className="text-sm text-gray-500">Sin número de WhatsApp disponible.</p>
                                            )}
                                        </div>
                                    )}
                                    {video360 && (
                                        <Button 
                                            variant="outline"
                                            className="w-full border-2 border-red-600 text-red-600 hover:bg-red-50 flex items-center justify-center gap-2"
                                            onClick={handleOpenVideo360}
                                        >
                                            <Box className="h-5 w-5" />
                                            <span>Ver Tour Virtual 360°</span>
                                        </Button>
                                    )}
                                    {/* <Link href="/contacto">
                                        <Button variant="outline" className="w-full">
                                            Solicitar visita
                                        </Button>
                                    </Link> */}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <SiteFooter />

            {/* Modal de selección de método de contacto */}
            {property && (
                <ContactMethodModal
                    propertyId={property.id}
                    propertyTitle={property.title}
                    propertyPrice={formattedPrice}
                    propertyOperation={consultOperation}
                    isOpen={isContactMethodModalOpen}
                    onClose={() => setIsContactMethodModalOpen(false)}
                    onSelectEmail={() => setIsConsultModalOpen(true)}
                />
            )}

            {/* Modal de consulta de propiedad */}
            {property && (
                <PropertyConsultForm
                    propertyId={property.id}
                    propertyTitle={property.title}
                    propertyPrice={formattedPrice}
                    propertyOperation={consultOperation}
                    isOpen={isConsultModalOpen}
                    onClose={() => setIsConsultModalOpen(false)}
                />
            )}

            {/* Modal de video 360 */}
            {property && property.videos && property.videos.length > 0 && (() => {
                const video360 = property.videos.find(
                    video => video.provider === "matterport" || video.provider_id === 3
                )
                if (!video360) return null
                
                return (
                    <Video360Modal
                        video={video360}
                        isOpen={isVideo360ModalOpen}
                        onClose={handleCloseVideo360Modal}
                    />
                )
            })()}

            {isImageModalOpen && property?.images && (
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
                    onClick={closeImageModal}
                >
                    <div className="relative max-w-7xl max-h-full w-full h-full flex items-center justify-center">
                        <button
                            className="absolute top-4 right-4 z-10 text-white hover:text-gray-300 transition-colors"
                            onClick={closeImageModal}
                        >
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                        
                        <RemoteImage
                            src={property.images[activeImageIndex]?.image || "/placeholder.svg"}
                            alt={`${property.title} - imagen ${activeImageIndex + 1}`}
                            fill
                            className="object-contain"
                            onClick={(e) => e.stopPropagation()}
                        />
                        
                        {property.images.length > 1 && (
                            <>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="absolute left-4 top-1/2 -translate-y-1/2 h-14 w-14 rounded-full bg-white/20 hover:bg-white/30 text-white border-white/30"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        changeImage('prev')
                                    }}
                                >
                                    <ChevronLeft className="h-8 w-8" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="icon"
                                    className="absolute right-4 top-1/2 -translate-y-1/2 h-14 w-14 rounded-full bg-white/20 hover:bg-white/30 text-white border-white/30"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        changeImage('next')
                                    }}
                                >
                                    <ChevronRight className="h-8 w-8" />
                                </Button>
                                
                                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3">
                                    {property.images.map((_, index) => (
                                        <button
                                            key={index}
                                            className={`h-3 w-3 rounded-full transition-colors ${
                                                index === activeImageIndex ? "bg-white" : "bg-white/50"
                                            }`}
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                setActiveImageIndex(index)
                                            }}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                        
                        <div className="absolute bottom-6 right-6 text-white/80 text-sm">
                            {activeImageIndex + 1} / {property.images.length}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}