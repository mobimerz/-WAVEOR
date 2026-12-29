export const STAR = "M50 0C53 34 58 46 100 50C58 54 53 66 50 100C47 66 42 54 0 50C42 46 47 34 50 0Z";
export function Star({ size = 16, className, style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d={STAR} fill="currentColor" />
    </svg>
  );
}
