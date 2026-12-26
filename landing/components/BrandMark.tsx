export function BrandMark({ size = 28 }: { size?: number }) {
  const icon = Math.round(size * 0.56);
  return (
    <span
      className="qn-mark"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
      aria-hidden="true"
    >
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="currentColor">
        <path d="M14 1 4 14h7l-1 9 10-13h-7z" />
      </svg>
    </span>
  );
}
