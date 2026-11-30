// Navegación móvil: resalta la sección actual y respeta los permisos del usuario.
import { Link } from 'react-router-dom';
import { MessageSquare, List, Map, User, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PropiedadesNavegacionInferior {
  active: 'dashboard' | 'chat' | 'history' | 'route' | 'profile' | 'colaborador';
}

export default function BottomNav({ active }: PropiedadesNavegacionInferior) {
  const elementosNavegacion = [
    { id: 'dashboard', label: 'Inicio', icon: Home, to: '/dashboard' },
    { id: 'chat', label: 'Chat IA', icon: MessageSquare, to: '/chat' },
    { id: 'history', label: 'Listas', icon: List, to: '/listas' },
    { id: 'route', label: 'Ruta', icon: Map, to: '/route' },
    { id: 'profile', label: 'Perfil', icon: User, to: '/profile' }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-background border-t border-border pb-[env(safe-area-inset-bottom,0px)] z-50">
      <nav className="flex items-center justify-around px-2 h-16 max-w-lg mx-auto">
        {elementosNavegacion.map(elemento => {
          const estaActivo = active === elemento.id;
          return (
            <Link 
              key={elemento.id} 
              to={elemento.to}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
                estaActivo ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <elemento.icon className={cn("h-5 w-5", estaActivo && "fill-current/20 stroke-[2.5px]")} />
              <span className={cn("text-[10px]", estaActivo ? "font-bold" : "font-medium")}>
                {elemento.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
