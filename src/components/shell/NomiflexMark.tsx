import { PLATFORM_NAME } from "@/lib/tenant";

interface NomiflexMarkProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
  // public: barras del color del texto y amarilla, para las páginas públicas en ambos temas.
  tone?: "brand" | "public";
}

// Tres franjas de turno desplazadas: el símbolo de la plataforma.
export function NomiflexMark({ size = 28, withWordmark = true, className = "", tone = "brand" }: NomiflexMarkProps) {
  const outer = tone === "public" ? "currentColor" : "#1263aa";
  const middle = tone === "public" ? "#ffc21a" : "#f59e0b";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
        <rect x="2" y="5" width="15" height="5" rx="2.5" fill={outer} />
        <rect x="9" y="12" width="17" height="5" rx="2.5" fill={middle} />
        <rect x="2" y="19" width="11" height="5" rx="2.5" fill={outer} />
      </svg>
      {withWordmark && (
        <span className="text-lg font-extrabold tracking-tight">{PLATFORM_NAME}</span>
      )}
    </span>
  );
}
