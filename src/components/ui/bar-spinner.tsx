import { cn } from "@/lib/utils";

const BARS = Array.from({ length: 12 }, (_, i) => i);

type BarSpinnerProps = {
  size?: number;
  color?: string;
  className?: string;
  style?: React.CSSProperties;
};

export function BarSpinner({ size = 20, color = "currentColor", className, style }: BarSpinnerProps) {
  return (
    <div
      data-slot="bar-spinner"
      aria-hidden="true"
      className={cn("bars-spinner-wrapper", className)}
      style={{
        "--spinner-size": `${size}px`,
        "--spinner-color": color,
        ...style,
      } as React.CSSProperties}
    >
      <div className="bars-spinner">
        {BARS.map((bar) => (
          <div key={bar} className="bar" />
        ))}
      </div>
    </div>
  );
}
