"use client"

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { SiteHeaderDark } from '@/components/ui/header-dark';
import { SiteFooter } from '@/components/ui/footer';
import { PropertyFilter, PropertyFilters } from '@/components/ui/property-filter';
import { getSalesProperties, getPropertyTypesForOperation } from '@/actions/gvamaxApi';
import type { Property } from '@/lib/properties/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RemoteImage } from '@/components/ui/remote-image'
import Link from 'next/link';
import { Bed, Bath, Maximize, MapPin, ChevronLeft, ChevronRight, Share2 } from 'lucide-react';
import { PromoBanner } from '@/components/promoBanner';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

export default function SalesPage() {
    const [properties, setProperties] = useState<Property[]>([]);
    const [filteredProperties, setFilteredProperties] = useState<Property[]>([]);
    const [visibleProperties, setVisibleProperties] = useState<Property[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [loadingMore, setLoadingMore] = useState<boolean>(false);
    const [activeImageIndex, setActiveImageIndex] = useState<Record<number, number>>({});
    const [currentPage, setCurrentPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [propertyTypes, setPropertyTypes] = useState<string[]>([]);
    const [currentFilters, setCurrentFilters] = useState<PropertyFilters>({});
    const observer = useRef<IntersectionObserver | null>(null);
    const propertiesPerPage = 6;
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const searchParamsString = searchParams.toString();

    const parseFiltersFromUrl = useCallback((): PropertyFilters => {
        const params = new URLSearchParams(searchParamsString);
        const typesParam = params.get('types');
        const propertyTypesFromUrl = typesParam
            ? typesParam.split(',').map((type) => type.trim().toLowerCase()).filter(Boolean)
            : [];

        return {
            propertyTypes: propertyTypesFromUrl,
        };
    }, [searchParamsString]);

    const updateUrlWithFilters = useCallback((filters: PropertyFilters) => {
        const params = new URLSearchParams(searchParamsString);

        if (filters.propertyTypes && filters.propertyTypes.length > 0) {
            params.set('types', filters.propertyTypes.join(','));
        } else {
            params.delete('types');
        }

        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
    }, [pathname, router, searchParamsString]);

    useEffect(() => {
        const fetchProperties = async () => {
            try {
                setLoading(true);
                const [propertiesData, typesData] = await Promise.all([
                    getSalesProperties(),
                    getPropertyTypesForOperation('sale')
                ]);
                setProperties(propertiesData);
                setPropertyTypes(typesData);
            } catch (error) {
                console.error("Error fetching sales properties:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchProperties();
    }, []);

    useEffect(() => {
        setCurrentFilters(parseFiltersFromUrl());
    }, [parseFiltersFromUrl]);

    useEffect(() => {
        if (!filteredProperties.length) return;

        const intervalIds: Record<number, NodeJS.Timeout> = {};

        filteredProperties.forEach(property => {
            if (property.images.length > 1) {
                intervalIds[property.id] = setInterval(() => {
                    setActiveImageIndex(prev => ({
                        ...prev,
                        [property.id]: ((prev[property.id] || 0) + 1) % property.images.length
                    }));
                }, 7000);
            }
        });

        return () => {
            Object.values(intervalIds).forEach(id => clearInterval(id));
        };
    }, [filteredProperties]);

    const handleFilterProperties = (filters: PropertyFilters) => {
        let filtered = [...properties];

        if (filters.location) {
            const locationLower = filters.location.toLowerCase();
            filtered = filtered.filter(property =>
                property.short_location?.toLowerCase().includes(locationLower) ||
                property.full_location?.toLowerCase().includes(locationLower)
            );
        }

        if (filters.minPrice) {
            filtered = filtered.filter(property => {
                const price = parseFloat(property.price.replace(/[^0-9.-]+/g, ""));
                return price >= filters.minPrice!;
            });
        }

        if (filters.maxPrice) {
            filtered = filtered.filter(property => {
                const price = parseFloat(property.price.replace(/[^0-9.-]+/g, ""));
                return price <= filters.maxPrice!;
            });
        }

        if (filters.propertyTypes && filters.propertyTypes.length > 0) {
            filtered = filtered.filter(property =>
                filters.propertyTypes!.some(type => 
                    property.type.toLowerCase() === type.toLowerCase()
                )
            );
        }

        if (filters.minBedrooms) {
            filtered = filtered.filter(property => property.bedrooms >= filters.minBedrooms!);
        }

        if (filters.minBathrooms) {
            filtered = filtered.filter(property => property.bathrooms >= filters.minBathrooms!);
        }

        if (filters.minArea) {
            filtered = filtered.filter(property => property.sqft >= filters.minArea!);
        }

        if (filters.minParkingSpots) {
            filtered = filtered.filter(property =>
                property.parking_lot_amount !== undefined &&
                property.parking_lot_amount >= filters.minParkingSpots!
            );
        }

        setFilteredProperties(filtered);
        setCurrentPage(1);
        setVisibleProperties(filtered.slice(0, propertiesPerPage));
        setHasMore(filtered.length > propertiesPerPage);
    };

    useEffect(() => {
        handleFilterProperties(currentFilters);
    }, [properties, currentFilters]);

    const handleFiltersChange = (filters: PropertyFilters) => {
        setCurrentFilters(filters);
        updateUrlWithFilters(filters);
    };

    const changePropertyImage = (propertyId: number, direction: 'next' | 'prev') => {
        const property = filteredProperties.find(p => p.id === propertyId);
        if (!property || property.images.length <= 1) return;

        setActiveImageIndex(prev => {
            const currentIndex = prev[propertyId] || 0;
            const totalImages = property.images.length;
            let newIndex;

            if (direction === 'next') {
                newIndex = (currentIndex + 1) % totalImages;
            } else {
                newIndex = (currentIndex - 1 + totalImages) % totalImages;
            }

            return { ...prev, [propertyId]: newIndex };
        });
    };

    const handleShareProperty = async (property: Property) => {
        const shareUrl = `${window.location.origin}/propiedades/${property.id}`;
        const shareData = {
            title: property.title,
            text: `${property.title} - ${property.price}`,
            url: shareUrl,
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
                toast.success('Propiedad compartida correctamente');
                return;
            }

            await navigator.clipboard.writeText(shareUrl);
            toast.success('Enlace copiado al portapapeles');
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') return;
            toast.error('No se pudo compartir la propiedad');
            console.error('Error sharing property:', error);
        }
    };

    const loadMoreProperties = useCallback(() => {
        if (loadingMore) return;

        const nextPage = currentPage + 1;
        const startIndex = currentPage * propertiesPerPage;
        const endIndex = startIndex + propertiesPerPage;

        if (endIndex >= filteredProperties.length) {
            setHasMore(false);
        }

        setLoadingMore(true);

        setTimeout(() => {
            setVisibleProperties(prevVisible => {
                const newItems = filteredProperties.slice(startIndex, endIndex);
                const existingIds = new Set(prevVisible.map(p => p.id));
                const uniqueNewItems = newItems.filter(item => !existingIds.has(item.id));

                return [...prevVisible, ...uniqueNewItems];
            });
            setCurrentPage(nextPage);
            setLoadingMore(false);
        }, 500);
    }, [currentPage, filteredProperties, loadingMore, propertiesPerPage]);

    const lastPropertyElementRef = useCallback((node: HTMLDivElement | null) => {
        if (loading || loadingMore) return;

        if (observer.current) observer.current.disconnect();

        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                loadMoreProperties();
            }
        });

        if (node) observer.current.observe(node);
    }, [loading, loadingMore, hasMore, loadMoreProperties]);

    useEffect(() => {
        setCurrentPage(1);
        setHasMore(filteredProperties.length > propertiesPerPage);
        setVisibleProperties(() => [...filteredProperties.slice(0, propertiesPerPage)]);
    }, [filteredProperties, propertiesPerPage]);

    return (
        <div className="flex min-h-screen flex-col bg-gray-50">
            <SiteHeaderDark />

            <main className="flex-1">
                {/* Hero Section */}
                <section className="relative h-[400px] md:h-[500px] bg-red-600 mb-10">
                    <div className="absolute inset-0 bg-black opacity-20"></div>
                    <div className="container mx-auto max-w-5xl">
                        <div className="relative z-10 h-[400px] md:h-[500px] flex flex-col justify-center items-center text-center text-white px-4">
                            <div className="mt-6 md:mt-0">
                                <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 mt-18">Propiedades en Venta</h1>
                                <p className="text-xl md:text-2xl max-w-2xl mx-auto">
                                    Encuentra el lugar de tus sueños entre nuestra selección de propiedades disponibles
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <div className="container mx-auto px-4 lg:px-8 py-8">

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
                        <aside className="lg:col-span-1">
                            <div className="sticky top-24">
                                <PropertyFilter 
                                    onFilter={handleFiltersChange}
                                    isRental={false}
                                    propertyTypes={propertyTypes}
                                    initialFilters={currentFilters}
                                />
                            </div>
                        </aside>

                        <div className="lg:col-span-3">
                            {loading ? (
                                <div className="flex justify-center items-center h-64">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between items-center mb-6">
                                        <h2 className="text-xl font-semibold">
                                            {filteredProperties.length} propiedades encontradas
                                        </h2>
                                    </div>

                                    {filteredProperties.length === 0 ? (
                                        <div className="bg-white p-8 rounded-lg text-center shadow-md">
                                            <p className="text-lg text-gray-600 mb-4">No se encontraron propiedades que coincidan con los filtros seleccionados.</p>
                                            <Button
                                                variant="outline"
                                                className="hover:bg-red-50 hover:text-red-600"
                                                onClick={() => handleFilterProperties({})}
                                            >
                                                Limpiar filtros
                                            </Button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                {visibleProperties.map((property, index) => {
                                                    const currentImageIndex = activeImageIndex[property.id] || 0;
                                                    const currentImage = property.images[currentImageIndex]?.image || "/placeholder.svg";
                                                    const isLastElement = index === visibleProperties.length - 1;

                                                    return (
                                                        <Card
                                                            key={property.id}
                                                            ref={isLastElement ? lastPropertyElementRef : undefined}
                                                            className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
                                                            onClick={() => window.location.href = `/propiedades/${property.id}`}
                                                        >
                                                            <div className="relative h-[250px] w-full">
                                                                <RemoteImage
                                                                    src={currentImage}
                                                                    alt={property.title}
                                                                    fill
                                                                    className="object-cover"
                                                                />

                                                                {property.images.length > 1 && (
                                                                    <div className="absolute inset-0 flex justify-between items-center px-2">
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="bg-black/30 text-white rounded-full h-9 w-9 hover:bg-black/50"
                                                                            onClick={(e) => {
                                                                                e.preventDefault();
                                                                                e.stopPropagation();
                                                                                changePropertyImage(property.id, 'prev');
                                                                            }}
                                                                        >
                                                                            <ChevronLeft className="h-6 w-6" />
                                                                        </Button>
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="bg-black/30 text-white rounded-full h-9 w-9 hover:bg-black/50"
                                                                            onClick={(e) => {
                                                                                e.preventDefault();
                                                                                e.stopPropagation();
                                                                                changePropertyImage(property.id, 'next');
                                                                            }}
                                                                        >
                                                                            <ChevronRight className="h-6 w-6" />
                                                                        </Button>
                                                                    </div>
                                                                )}

                                                                {property.images.length > 1 && (
                                                                    <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1">
                                                                        {property.images.map((_, imgIndex) => (
                                                                            <div
                                                                                key={imgIndex}
                                                                                className={`h-1.5 w-1.5 rounded-full ${
                                                                                    imgIndex === currentImageIndex ? 'bg-white' : 'bg-white/50'
                                                                                }`}
                                                                            ></div>
                                                                        ))}
                                                                    </div>
                                                                )}

                                                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent h-24" />
                                                                <div className="absolute bottom-4 left-4 text-white">
                                                                    <div className="text-2xl font-bold">{property.price}</div>
                                                                </div>

                                                                <div className="absolute top-4 left-4">
                                                                    <div className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                                                                        En venta
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="p-6">
                                                                <h3 className="text-xl font-bold mb-2">{property.title}</h3>
                                                                <div className="flex items-center text-gray-500 mb-4">
                                                                    <MapPin className="h-4 w-4 mr-1" />
                                                                    {property.short_location}
                                                                </div>
                                                                <div className="flex justify-between mb-6">
                                                                    {property.bedrooms > 0 && (
                                                                        <div className="flex items-center">
                                                                            <Bed className="h-5 w-5 mr-1 text-gray-400" />
                                                                            <span>{property.bedrooms} Dor</span>
                                                                        </div>
                                                                    )}
                                                                    {property.bathrooms > 0 && (
                                                                        <div className="flex items-center">
                                                                            <Bath className="h-5 w-5 mr-1 text-gray-400" />
                                                                            <span>{property.bathrooms} Baños</span>
                                                                        </div>
                                                                    )}
                                                                    {property.sqft > 0 && (
                                                                        <div className="flex items-center">
                                                                            <Maximize className="h-5 w-5 mr-1 text-gray-400" />
                                                                            <span>{property.sqft} m²</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <Button
                                                                        variant="outline"
                                                                        className="w-full hover:bg-red-50 hover:text-red-600"
                                                                        onClick={(e) => {
                                                                            e.preventDefault();
                                                                            e.stopPropagation();
                                                                            handleShareProperty(property);
                                                                        }}
                                                                    >
                                                                        <Share2 className="h-4 w-4 mr-2" />
                                                                        Compartir
                                                                    </Button>
                                                                    <Link href={`/propiedades/${property.id}`}>
                                                                        <Button className="w-full bg-red-600 hover:bg-red-700">
                                                                        Ver Detalles
                                                                        </Button>
                                                                    </Link>
                                                                </div>
                                                            </div>
                                                        </Card>
                                                    );
                                                })}
                                                
                                                {!loadingMore && visibleProperties.length > 0 && (
                                                    <Card className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                                                        <PromoBanner 
                                                            title="¿No encontraste lo que buscabas?"
                                                            description="Contamos con un equipo de agentes especializados para ayudarte a encontrar el lugar perfecto para vos."
                                                            buttonText="Contáctanos"
                                                            buttonLink="/contacto"
                                                        />
                                                    </Card>
                                                )}
                                            </div>

                                            {loadingMore && (
                                                <div className="flex justify-center mt-8 mb-8">
                                                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-red-600"></div>
                                                </div>
                                            )}
                                            
                                            {!hasMore && visibleProperties.length > 0 && filteredProperties.length > propertiesPerPage && (
                                                <div className="text-center text-gray-500 py-8">
                                                    Llegaste al final de la lista.
                                                </div>
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <SiteFooter />
        </div>
    );
}