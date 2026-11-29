// Navegación adaptable de la portada; controla apertura, cierre y desplazamiento del menú móvil.
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, Moon, ShoppingBasket, Sun, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useTheme } from "@/lib/useTheme";
import datosPortada from '@/features/landing/landing.json';

export function LandingNavbar() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { esOscuro, alternarTema } = useTheme();

  // Cierra con Escape y bloquea el desplazamiento del fondo durante la apertura.
  useEffect(() => {
    if (!menuAbierto) return;
    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setMenuAbierto(false);
    };
    document.addEventListener("keydown", manejarTecla);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", manejarTecla);
      document.body.style.overflow = "";
    };
  }, [menuAbierto]);

  return (
    <nav className="sticky top-0 z-50 bg-background/85 backdrop-blur-[14px] border-b-2 border-border">
      <div className="max-w-[1300px] mx-auto px-4 md:px-6 flex items-center justify-between gap-8 h-[76px]">
        <Link to="/" className="flex items-center gap-3 no-underline text-foreground">
          <span className="relative w-[44px] h-[44px] rounded-[var(--radius)] flex items-center justify-center text-[1.25rem] text-primary-foreground bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dark)] border-2 border-border shadow-[3px_3px_0_var(--color-border)] overflow-hidden">
            <div className="absolute inset-0 pointer-events-none" style={{ background: "repeating-linear-gradient(115deg, transparent 0 5px, oklch(0.2 0.02 60 / 0.12) 5px 6px)" }} />
            <ShoppingBasket size={20} className="relative z-10" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none font-['Fraunces'] font-bold text-[1.25rem]">
            RutaAhorro
          </span>
        </Link>

        <ul className="hidden md:flex gap-8 list-none flex-1 justify-center">
          {datosPortada.navigation.map((enlace) => (
            <li key={enlace.href}>
              <a href={enlace.href} className="relative py-[10px] text-[0.875rem] font-bold text-foreground no-underline transition-colors duration-200 hover:text-[var(--brand)] group">
                {enlace.label}
                <span className="absolute left-0 bottom-0 w-0 h-[2px] bg-[var(--brand)] rounded-sm transition-all duration-250 ease-out group-hover:w-full"></span>
              </a>
            </li>
          ))}
        </ul>

        <div className="flex gap-3 items-center">
          <div className="hidden md:flex gap-3">
            <Link className={buttonVariants({ size: "sm" })} to="/login">Iniciar sesión</Link>
          </div>
          <button
            type="button"
            className="md:hidden inline-flex items-center justify-center w-[44px] h-[44px] border-2 border-border rounded-[var(--radius)] bg-card text-foreground"
            aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuAbierto}
            onClick={() => setMenuAbierto((abierto) => !abierto)}
          >
            {menuAbierto
              ? <X size={20} aria-hidden="true" />
              : <Menu size={20} aria-hidden="true" />
            }
          </button>
          <button
            type="button"
            onClick={alternarTema}
            aria-label={esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-pressed={esOscuro}
            className="inline-flex items-center justify-center w-10 h-10 border-2 border-border rounded-[var(--radius)] bg-card text-foreground hover:bg-accent transition-colors cursor-pointer"
          >
            {esOscuro ? (
              <Sun size={18} aria-hidden="true" />
            ) : (
              <Moon size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuAbierto && (
        <div
          className="fixed inset-0 top-[76px] bg-black/40 z-30 md:hidden"
          aria-hidden="true"
          onClick={() => setMenuAbierto(false)}
        />
      )}

      {menuAbierto && (
        <div className="flex flex-col gap-1 p-4 border-t-2 border-border bg-card absolute top-[76px] left-0 w-full shadow-[0_15px_25px_-5px_rgb(0_0_0/0.15)] z-40 md:hidden">
          {datosPortada.navigation.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="text-foreground font-bold no-underline min-h-[44px] flex items-center px-2 rounded-[var(--radius)] hover:bg-muted transition-colors"
              onClick={() => setMenuAbierto(false)}
            >
              {enlace.label}
            </a>
          ))}
          <Link
            to="/login"
            className={buttonVariants({ size: "lg" }) + " w-full mt-2 justify-center"}
            onClick={() => setMenuAbierto(false)}
          >
            Iniciar sesión
          </Link>
        </div>
      )}
    </nav>
  );
}
