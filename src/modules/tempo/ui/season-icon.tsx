"use client";

import { Flower2, Leaf, Moon, Snowflake, Sparkles, Sun } from "lucide-react";
import type { SeasonIconId } from "../domain/types";

interface SeasonIconProps {
  icon: SeasonIconId;
  className?: string;
  color?: string;
}

export function SeasonIcon({
  icon,
  className = "size-4",
  color,
}: SeasonIconProps) {
  const style = color ? { color } : undefined;

  switch (icon) {
    case "spring":
      return <Flower2 className={className} style={style} />;
    case "summer":
    case "sun":
      return <Sun className={className} style={style} />;
    case "fall":
      return <Leaf className={className} style={style} />;
    case "winter":
      return <Snowflake className={className} style={style} />;
    case "moon":
      return <Moon className={className} style={style} />;
    default:
      return <Sparkles className={className} style={style} />;
  }
}
