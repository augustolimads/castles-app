"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { getItemQualityMeta } from "../../item-quality";

interface ItemQualityThumbnailProps {
  src: string;
  alt: string;
  classification?: string | null;
  size?: "sm" | "lg";
  className?: string;
}

/**
 * Thumbnail de item com borda colorida/gradiente + aura (`box-shadow`)
 * conforme a qualidade. Para itens comuns, mantém a aparência padrão discreta.
 */
export function ItemQualityThumbnail({
  src,
  alt,
  classification,
  size = "sm",
  className,
}: ItemQualityThumbnailProps) {
  const quality = getItemQualityMeta(classification);
  const pixelSize = size === "lg" ? 56 : 28;
  const isHttp = src.startsWith("http://");

  if (!quality) {
    return (
      <span
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center overflow-hidden border bg-accent/40",
          size === "lg" ? "h-14 w-14 rounded-lg" : "h-7 w-7 rounded",
          className,
        )}
      >
        <Image
          src={src}
          alt={alt}
          width={pixelSize}
          height={pixelSize}
          unoptimized={isHttp}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      title={quality.label}
      style={quality.thumbFrameStyle}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        size === "lg" ? "h-14 w-14 rounded-lg" : "h-7 w-7 rounded-md",
        quality.thumbFrameClass,
        className,
      )}
    >
      <span
        className={cn(
          "flex h-full w-full items-center justify-center overflow-hidden bg-background/90",
          size === "lg" ? "rounded-[6px]" : "rounded-[4px]",
        )}
      >
        <Image
          src={src}
          alt={alt}
          width={pixelSize}
          height={pixelSize}
          unoptimized={isHttp}
          className="h-full w-full object-cover"
        />
      </span>
    </span>
  );
}

interface ItemQualityBadgeProps {
  classification?: string | null;
  className?: string;
}

/**
 * Badge curta com a cor da qualidade ao lado do nome do item.
 * Não renderiza nada para itens comuns.
 */
export function ItemQualityBadge({
  classification,
  className,
}: ItemQualityBadgeProps) {
  const quality = getItemQualityMeta(classification);
  if (!quality) return null;

  return (
    <span
      title={`Qualidade: ${quality.label}`}
      style={quality.badgeStyle}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap",
        quality.badgeClass,
        className,
      )}
    >
      {quality.shortLabel}
    </span>
  );
}
