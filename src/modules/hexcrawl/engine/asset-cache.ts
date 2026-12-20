"use client";

import { HEX_LANDMARKS, HEX_TERRAINS, HEX_TOKENS } from "../domain/types";

export interface LoadedImageAsset {
  img: HTMLImageElement;
  loaded: boolean;
  /** Recorte justo dos pixels não-transparentes (usado para encaixar PNGs de terreno sem folga) */
  crop: {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
  };
}

const cache = new Map<string, LoadedImageAsset>();
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function measureOpaqueCrop(img: HTMLImageElement): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
} {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const fallback = { sx: 0, sy: 0, sw: w, sh: h };

  if (typeof document === "undefined" || w === 0 || h === 0) {
    return fallback;
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return fallback;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        const alpha = data[rowOffset + x * 4 + 3];
        if (alpha > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return fallback;

    return {
      sx: minX,
      sy: minY,
      sw: maxX - minX + 1,
      sh: maxY - minY + 1,
    };
  } catch {
    return fallback;
  }
}

export function getOrLoadHexAsset(
  src: string,
  computeCrop = false,
): LoadedImageAsset | null {
  if (typeof window === "undefined") return null;

  const existing = cache.get(src);
  if (existing) return existing;

  const img = new Image();
  const entry: LoadedImageAsset = {
    img,
    loaded: false,
    crop: { sx: 0, sy: 0, sw: 0, sh: 0 },
  };
  cache.set(src, entry);

  img.onload = () => {
    entry.crop = computeCrop
      ? measureOpaqueCrop(img)
      : {
          sx: 0,
          sy: 0,
          sw: img.naturalWidth || img.width,
          sh: img.naturalHeight || img.height,
        };
    entry.loaded = true;
    notifyListeners();
  };
  img.src = src;

  return entry;
}

export function preloadAllHexcrawlAssets() {
  if (typeof window === "undefined") return;
  for (const terrain of HEX_TERRAINS) {
    getOrLoadHexAsset(terrain.imageSrc, true);
  }
  for (const landmark of HEX_LANDMARKS) {
    getOrLoadHexAsset(landmark.imageSrc, false);
  }
  for (const token of HEX_TOKENS) {
    getOrLoadHexAsset(token.imageSrc, false);
  }
}

export function subscribeHexcrawlAssets(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
