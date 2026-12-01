"use client";

import { Images } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { IconGalleryModal } from "./icon-gallery-modal";

export interface IconPickerButtonProps {
  value?: string;
  onSelect: (iconPath: string) => void;
  label?: string;
  modalTitle?: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "outline" | "secondary" | "ghost";
  className?: string;
  disabled?: boolean;
}

export function IconPickerButton({
  value,
  onSelect,
  label,
  modalTitle = "Galeria de Ícones",
  size = "default",
  variant = "outline",
  className,
  disabled,
}: IconPickerButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={label ? size : "icon"}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={label || "Escolher ícone da galeria"}
        aria-label={label || "Escolher ícone da galeria"}
        className={cn("shrink-0 cursor-pointer", className)}
      >
        <Images className="h-4 w-4" />
        {label ? <span>{label}</span> : null}
      </Button>

      <IconGalleryModal
        open={open}
        onOpenChange={setOpen}
        value={value}
        onSelect={onSelect}
        title={modalTitle}
      />
    </>
  );
}
