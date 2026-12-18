"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useConfig } from "@/hooks/use-config";
import { cn } from "@/lib/utils";
import {
  createTaleSpireMiniThumbnailElement,
  useTaleSpireRuntimeStore,
} from "@/modules/talespire";
import { isDefaultOrEmptyPortrait } from "../../stores/character";

interface TaleSpireMiniThumbnailProps {
  /** URL atual do portrait cadastrado na ficha */
  portrait?: string | null;
  /** boardAssetId ativo da miniatura TaleSpire vinculada à ficha */
  boardAssetId?: string;
  /** Tamanho em pixels solicitado ao TaleSpire (ex.: 48, 128, 256) */
  size?: number;
  /** Classes aplicadas ao container quando a thumbnail do TaleSpire é exibida */
  className?: string;
  /** Conteúdo padrão (ex.: <img> ou <Avatar>) exibido caso não use a thumbnail do TaleSpire */
  fallback: ReactNode;
}

/**
 * Substitui automaticamente o retrato padrão/vazio pela thumbnail oficial da miniatura
 * do TaleSpire (via TS.contentPacks) quando o modo TaleSpire estiver ativo dentro do Symbiote.
 * Caso o usuário tenha cadastrado um retrato personalizado ou esteja fora do Symbiote,
 * renderiza o `fallback` normalmente.
 */
export function TaleSpireMiniThumbnail({
  portrait,
  boardAssetId,
  size = 128,
  className,
  fallback,
}: TaleSpireMiniThumbnailProps) {
  const enableTaleSpireSymbiote = useConfig(
    (state) => state.enableTaleSpireSymbiote,
  );
  const hasContentPacksApi = useTaleSpireRuntimeStore(
    (state) => state.hasContentPacksApi,
  );

  const [mounted, setMounted] = useState(false);
  const [thumbElement, setThumbElement] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const shouldUseMiniThumbnail =
    mounted &&
    enableTaleSpireSymbiote &&
    hasContentPacksApi &&
    Boolean(boardAssetId) &&
    isDefaultOrEmptyPortrait(portrait);

  useEffect(() => {
    if (!shouldUseMiniThumbnail || !boardAssetId) {
      setThumbElement(null);
      return;
    }

    let cancelled = false;

    void createTaleSpireMiniThumbnailElement(boardAssetId, size).then((el) => {
      if (!cancelled) {
        setThumbElement(el);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shouldUseMiniThumbnail, boardAssetId, size]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    host.replaceChildren();
    if (thumbElement) {
      host.appendChild(thumbElement);
    }

    return () => {
      host.replaceChildren();
    };
  }, [thumbElement]);

  if (!shouldUseMiniThumbnail || !thumbElement) {
    return <>{fallback}</>;
  }

  return (
    <div
      ref={hostRef}
      role="img"
      aria-label="Thumbnail da miniatura do TaleSpire"
      className={cn(
        "flex items-center justify-center overflow-hidden bg-muted/60",
        className,
      )}
    />
  );
}
