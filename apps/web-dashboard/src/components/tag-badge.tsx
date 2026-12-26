"use client";

import type { ComponentProps } from "react";

import { useIsDark } from "@/hooks/use-dark";
import { getHashColor } from "@/lib/hash-color";
import { cn } from "@/lib/utils";

export interface TagBadgeProps extends Omit<ComponentProps<"span">, "children"> {
  /** Tag name to display */
  name: string;
  /** String to hash for color (defaults to name) */
  colorKey?: string;
  /** Size variant */
  size?: "sm" | "md";
}

/**
 * Colored pill displaying a tag with label only (no icon).
 * Color is computed from a stable hash of `colorKey` (or `name`).
 */
export function TagBadge({ name, colorKey, size = "md", className, ...props }: TagBadgeProps) {
  const isDark = useIsDark();
  const { fg, bg } = getHashColor(colorKey ?? name, isDark);

  return (
    <span
      className={cn(
        "inline-flex min-w-0 max-w-full items-center rounded-basalt-full font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-1 text-basalt-sm" : "px-3 py-1 text-basalt-base",
        className,
      )}
      title={name}
      style={{ color: fg, backgroundColor: bg }}
      {...props}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}
