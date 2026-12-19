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
  const pixelSize = size === "lg" ? 56 : 32;
  const isHttp = src.startsWith("http://");

  if (!quality) {
    return (
      <span
        style={{ borderRadius: size === "lg" ? "10px" : "7px" }}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center overflow-hidden border bg-accent/40",
          size === "lg" ? "h-14 w-14" : "h-7 w-7",
          className,
        )}
      >
        <Image
          src={src}
          alt={alt}
          width={pixelSize}
          height={pixelSize}
          unoptimized={isHttp}
          className="block h-full w-full object-cover"
        />
      </span>
    );
  }

  const outerRadius = size === "lg" ? "10px" : "8px";
  const innerRadius = size === "lg" ? "7px" : "5.5px";

  return (
    <span
      title={quality.label}
      style={{
        padding: size === "lg" ? "3px" : "2.5px",
        borderRadius: outerRadius,
        ...quality.thumbFrameStyle,
      }}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-visible box-border",
        size === "lg" ? "h-14 w-14" : "h-8 w-8",
        quality.thumbFrameClass,
        className,
      )}
    >
      <span
        style={{ borderRadius: innerRadius }}
        className="block h-full w-full min-h-0 min-w-0 overflow-hidden bg-background/90"
      >
        <Image
          src={src}
          alt={alt}
          width={pixelSize}
          height={pixelSize}
          unoptimized={isHttp}
          style={{ borderRadius: innerRadius }}
          className="block h-full w-full object-cover"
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
