import { cn } from "@/lib/utils";

export function ScoreGauge({
  value,
  label,
  hint,
  size = 120,
  thickness = 10,
  className
}: {
  value: number;
  label: string;
  hint?: string;
  size?: number;
  thickness?: number;
  className?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  const radius = (size - thickness) / 2;
  const c = 2 * Math.PI * radius;
  const offset = c - (v / 100) * c;

  const color =
    v >= 80 ? "#34d399" : v >= 60 ? "#fbbf24" : v >= 40 ? "#fb923c" : "#fb7185";

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id={`g-${label}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.9" />
              <stop offset="100%" stopColor={color} stopOpacity="0.6" />
            </linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="hsl(var(--border))" strokeWidth={thickness} fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#g-${label})`}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            fill="none"
            className="transition-all duration-700"
            style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums" style={{ color }}>{v}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{hint ?? "score"}</span>
        </div>
      </div>
      <p className="mt-2 text-xs font-medium text-muted-foreground">{label}</p>
    </div>
  );
}
