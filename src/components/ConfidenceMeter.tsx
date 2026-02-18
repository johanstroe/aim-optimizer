import { useEffect, useRef } from 'react';

interface ConfidenceMeterProps {
  confidence: number; // 0–100
  size?: 'sm' | 'md' | 'lg';
}

export default function ConfidenceMeter({ confidence, size = 'md' }: ConfidenceMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const dimensions = { sm: 80, md: 120, lg: 160 };
  const dim = dimensions[size];
  const strokeWidth = size === 'sm' ? 6 : size === 'md' ? 8 : 10;

  const getColor = (val: number) => {
    if (val >= 70) return 'hsl(140, 80%, 45%)';
    if (val >= 40) return 'hsl(45, 100%, 55%)';
    return 'hsl(25, 100%, 55%)';
  };

  const getLabel = (val: number) => {
    if (val >= 70) return 'High';
    if (val >= 40) return 'Medium';
    return 'Low';
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = dim * dpr;
    canvas.height = dim * dpr;
    canvas.style.width = `${dim}px`;
    canvas.style.height = `${dim}px`;
    ctx.scale(dpr, dpr);

    const cx = dim / 2;
    const cy = dim / 2;
    const radius = (dim / 2) - strokeWidth;
    const startAngle = Math.PI * 0.75;
    const fullArc = Math.PI * 1.5;

    // Track
    ctx.clearRect(0, 0, dim, dim);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, startAngle + fullArc);
    ctx.strokeStyle = 'hsl(220, 15%, 18%)';
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Progress (animated)
    const color = getColor(confidence);
    const targetAngle = startAngle + (confidence / 100) * fullArc;
    
    // Glow effect
    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, targetAngle);
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.stroke();
    
    ctx.shadowBlur = 0;
  }, [confidence, dim, strokeWidth]);

  const color = getColor(confidence);
  const label = getLabel(confidence);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <canvas ref={canvasRef} />
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="stat-value text-lg font-bold" style={{ color }}>
            {confidence}%
          </span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
