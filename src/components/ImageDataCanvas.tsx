'use client';

import { useEffect, useRef } from 'react';
import { drawImageDataToCanvas } from '@/lib/canvas';
import { cn } from 'cn';

interface ImageDataCanvasProps {
  image: ImageData;
  alt: string;
  className?: string;
  interactivePicker?: boolean;
  /** Tinggi tampilan maksimum (px). Gambar diskalakan mengisi lebar kolom sampai batas ini. */
  maxHeight?: number;
  onPickPixel?: (x: number, y: number) => void;
}

export function ImageDataCanvas({
  image,
  alt,
  className,
  interactivePicker = false,
  maxHeight = 640,
  onPickPixel,
}: ImageDataCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawImageDataToCanvas(canvas, image);
  }, [image]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactivePicker || !onPickPixel) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scaleX = image.width / rect.width;
    const scaleY = image.height / rect.height;
    const px = Math.floor((e.clientX - rect.left) * scaleX);
    const py = Math.floor((e.clientY - rect.top) * scaleY);
    onPickPixel(px, py);
  };

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={alt}
      style={{
        aspectRatio: `${image.width} / ${image.height}`,
        maxWidth: `${Math.round((maxHeight * image.width) / image.height)}px`,
      }}
      onClick={handleClick}
      className={cn(
        'block h-auto w-full rounded-lg border border-border bg-white',
        interactivePicker && 'cursor-crosshair ring-2 ring-primary/40',
        className,
      )}
    />
  );
}
