export function Sparkline({ data, up }: { data?: number[]; up: boolean }) {
  if (!data || data.length < 2) return <div className="h-8 w-24 rounded bg-white/5" />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const width = 96;
  const height = 32;
  const points = data
    .map((value, index) => {
      const x = (index / (data.length - 1)) * width;
      const y = max === min ? height / 2 : height - ((value - min) / (max - min)) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline fill="none" stroke={up ? "#2fce9a" : "#ff5d73"} strokeWidth="1.6" points={points} />
    </svg>
  );
}
