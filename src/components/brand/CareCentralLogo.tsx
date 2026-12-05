import { cn } from "@/lib/utils";

interface Props {
  className?: string;
  size?: number;
  withText?: boolean;
}

/**
 * Marca en texto. El logotipo definitivo de MILI está pendiente, así que se
 * muestra el nombre (o su inicial) con los colores de la marca.
 */
export function CareCentralLogo({ className, size = 40, withText = false }: Props) {
  if (withText) {
    return (
      <span
        role="img"
        aria-label="MILI"
        className={cn("inline-block bg-clip-text font-heading font-extrabold leading-none tracking-tight text-transparent", className)}
        style={{ fontSize: Math.round(size * 0.62), backgroundImage: "var(--gradient-brand)" }}
      >
        MILI
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label="MILI"
      className={cn("inline-flex items-center justify-center rounded-lg font-heading font-extrabold leading-none text-primary-foreground", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5), background: "var(--gradient-brand)" }}
    >
      M
    </span>
  );
}
