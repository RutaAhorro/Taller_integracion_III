// Cabecera con búsqueda, acceso al menú y acciones de la sesión.
import { useState, type FormEvent, useEffect, useRef } from 'react'
import { Menu, MapPin, Search, ShoppingBasket, CircleUserRound, Bot, User, LogOut, Compass, ListChecks, Route, Shield, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { ROUTES } from '@/app/routes'
import { useAuth } from '@/features/autenticacion/useAuth'
import { useCart } from '@/features/catalogo/CartContext'
import { normalizeRole, ROLE_ADMIN } from '@/features/autenticacion/roles'
import { useTheme } from '@/lib/useTheme'

type PropiedadesNavegacionSuperior = {
    query: string
    onQueryChange: (valor: string) => void
    onMenuClick: () => void
    sidebarOpen: boolean
    onResetFilters: () => void
    activeCity?: string
}

export function TopNav({ query, onQueryChange, onMenuClick, sidebarOpen, onResetFilters, activeCity = "Temuco" }: PropiedadesNavegacionSuperior) {
    const [menuDesplegableAbierto, setMenuDesplegableAbierto] = useState(false);
    const [consultaLocal, setConsultaLocal] = useState(query || '');
    const botonMenuUsuarioRef = useRef<HTMLButtonElement | null>(null);
    const navegar = useNavigate();
    const { user, isGuest, logout, isLoggingOut } = useAuth();
    const esAdmin = normalizeRole(user?.rol) === ROLE_ADMIN;
    const { pathname } = useLocation();
    const { totalItems, totalPrice, setIsCartOpen } = useCart();
    const { esOscuro, alternarTema } = useTheme();

    useEffect(() => {
        setConsultaLocal(query || '');
    }, [query]);

    // Cierra el menú con Escape y devuelve el foco al disparador por accesibilidad.
    useEffect(() => {
        if (!menuDesplegableAbierto) return;
        const cerrarConEscape = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') {
                setMenuDesplegableAbierto(false);
                botonMenuUsuarioRef.current?.focus();
            }
        };
        window.addEventListener('keydown', cerrarConEscape);
        return () => window.removeEventListener('keydown', cerrarConEscape);
    }, [menuDesplegableAbierto]);

    const manejarBusqueda = (evento: FormEvent) => {
        evento.preventDefault();
        onQueryChange(consultaLocal);
        navegar(ROUTES.CATALOGO);
    };

    return (
        <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 md:gap-6 md:px-6">
                <Button
                    variant="ghost"
                    className="h-10 gap-1.5 px-2.5 sm:px-3 rounded-full shrink-0"
                    onClick={onMenuClick}
                    aria-label="Abrir filtros"
                    aria-controls="catalog-filters"
                    aria-expanded={sidebarOpen}
                    aria-haspopup="dialog"
                    title="Abrir filtros"
                >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                    <span className="hidden sm:inline text-xs font-semibold">Filtros</span>
                </Button>

                <Link
                    to="/dashboard"
                    aria-label="Ir al inicio"
                    className="flex items-center gap-2 shrink-0"
                    onClick={onResetFilters}
                >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                        <ShoppingBasket className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="hidden text-lg font-semibold tracking-tight sm:inline text-foreground">
                        Ruta<span className="text-primary">Ahorro</span>
                    </span>
                </Link>

                <form
                    role="search"
                    className="relative min-w-0 flex-1"
                    onSubmit={manejarBusqueda}
                >
                    <label htmlFor="product-search" className="sr-only">
                        Buscar productos
                    </label>
                    <Search
                        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground hidden md:block"
                        aria-hidden="true"
                    />
                    <input
                        id="product-search"
                        type="search"
                        value={consultaLocal}
                        onChange={(evento) => setConsultaLocal(evento.target.value)}
                        placeholder="Buscar productos"
                        autoComplete="off"
                        className="h-11 w-full rounded-full border border-input bg-background pl-4 md:pl-12 pr-12 md:pr-28 text-sm md:text-base outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <Button
                        type="submit"
                        size="sm"
                        className="absolute right-1.5 top-1/2 h-8 w-8 md:w-auto -translate-y-1/2 hover:-translate-y-1/2 hover:scale-105 hover:brightness-110 active:-translate-y-1/2 active:scale-95 hover:shadow-none active:shadow-none rounded-full p-0 md:px-4 flex items-center justify-center transition-all"
                        aria-label="Ejecutar búsqueda"
                    >
                        <span className="hidden md:inline">Buscar</span>
                        <Search className="h-4 w-4 md:hidden" />
                    </Button>
                </form>

                <Link
                    to="/chat"
                    className="hidden sm:flex lg:hidden items-center gap-2 h-11 px-4 rounded-full bg-primary hover:brightness-110 hover:scale-105 text-primary-foreground font-semibold transition-all shrink-0 shadow-sm focus-visible:ring-2 focus-visible:ring-offset-2"
                >
                    <Bot className="h-5 w-5" />
                    <span>Asistente IA</span>
                </Link>

                <nav aria-label="Navegación principal" className="hidden lg:flex items-center gap-1 shrink-0">
                    {[
                        { ruta: ROUTES.CATALOGO, etiqueta: 'Explorar', Icono: Compass, activa: pathname === ROUTES.CATALOGO || pathname.startsWith('/producto/') },
                        { ruta: ROUTES.LISTAS, etiqueta: 'Listas', Icono: ListChecks, activa: pathname.startsWith(ROUTES.LISTAS) },
                        { ruta: ROUTES.RUTA, etiqueta: 'Ruta', Icono: Route, activa: pathname.startsWith(ROUTES.RUTA) },
                        { ruta: ROUTES.CHAT, etiqueta: 'Chat IA', Icono: Bot, activa: pathname.startsWith(ROUTES.CHAT) },
                        ...(esAdmin ? [{ ruta: ROUTES.ADMIN, etiqueta: 'Admin', Icono: Shield, activa: pathname.startsWith(ROUTES.ADMIN) }] : []),
                    ].map(({ ruta, etiqueta, Icono, activa }) => (
                        <Link
                            key={ruta}
                            to={ruta}
                            aria-current={activa ? 'page' : undefined}
                            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
                                activa
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'text-foreground/80 hover:bg-accent hover:text-foreground'
                            }`}
                        >
                            <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{etiqueta}</span>
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-2 shrink-0">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 rounded-full border border-border bg-background shadow-sm hover:bg-accent transition-colors"
                        onClick={alternarTema}
                        aria-label={esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                        title={esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                        aria-pressed={esOscuro}
                    >
                        {esOscuro ? (
                            <Sun className="h-5 w-5" aria-hidden="true" />
                        ) : (
                            <Moon className="h-5 w-5" aria-hidden="true" />
                        )}
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="relative h-10 w-10 rounded-full border border-border bg-background shadow-sm hover:bg-accent transition-colors md:h-11 md:w-auto md:gap-2 md:rounded-full md:px-3"
                        onClick={() => setIsCartOpen(true)}
                        aria-label="Ver carrito"
                        title="Ver carrito"
                    >
                        <ShoppingBasket className="h-5 w-5 shrink-0" aria-hidden="true" />
                        {totalItems > 0 && (
                            <span className="absolute -right-2 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-background">
                                {totalItems}
                            </span>
                        )}
                        {totalItems > 0 && totalPrice !== null && (
                            <span className="hidden md:inline text-xs font-bold leading-none">
                                ${totalPrice.toLocaleString("es-CL")}
                            </span>
                        )}
                    </Button>
                    <div
                        className="hidden h-10 items-center gap-2 rounded-full border border-border px-3.5 xl:flex"
                    >
                        <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="text-xs font-semibold leading-tight text-foreground">
                            {activeCity}
                        </span>
                    </div>
                    {!isGuest && user ? (
                        <div className="relative hidden md:block">
                            <Button
                                ref={botonMenuUsuarioRef}
                                variant="ghost"
                                size="icon"
                                className="h-10 w-10 rounded-full border border-border shadow-sm bg-background hover:bg-accent transition-colors"
                                aria-label="Menú de usuario"
                                aria-expanded={menuDesplegableAbierto}
                                onClick={() => setMenuDesplegableAbierto(!menuDesplegableAbierto)}
                            >
                                <CircleUserRound className="h-6 w-6 text-foreground/80" aria-hidden="true" />
                            </Button>

                            {menuDesplegableAbierto && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setMenuDesplegableAbierto(false)} />
                                    <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                                        <Link
                                            to="/profile"
                                            onClick={() => setMenuDesplegableAbierto(false)}
                                            className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-accent transition-colors"
                                        >
                                            <User className="h-4 w-4" />
                                            Mi Perfil
                                        </Link>
                                        <div className="h-px bg-border w-full" />
                                        <Link to={ROUTES.LISTAS} onClick={() => setMenuDesplegableAbierto(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-accent transition-colors">
                                            <ShoppingBasket className="h-4 w-4" />
                                            Mis listas
                                        </Link>
                                        {esAdmin && (
                                            <Link to={ROUTES.ADMIN} onClick={() => setMenuDesplegableAbierto(false)} className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-accent transition-colors">
                                                <Shield className="h-4 w-4" />
                                                Panel Admin
                                            </Link>
                                        )}
                                        <button
                                            disabled={isLoggingOut}
                                            onClick={async () => {
                                                setMenuDesplegableAbierto(false);
                                                await logout();
                                                navegar('/login');
                                            }}
                                            className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
                                        >
                                            <LogOut className="h-4 w-4" />
                                            {isLoggingOut ? 'Cerrando sesión…' : 'Cerrar Sesión'}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    ) : isGuest || !user ? (
                        <Link
                            to={ROUTES.LOGIN}
                            className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-2 text-sm font-semibold hover:bg-accent transition-colors whitespace-nowrap shrink-0"
                        >
                            Iniciar sesión
                        </Link>
                    ) : null}
                </div>
            </div>
        </header>
    )
}
