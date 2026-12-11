import { Slot } from "@radix-ui/react-slot";
import type { ComponentProps } from "react";

export function Button({
  asChild = false,
  className = "",
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      {...(!asChild && { type: "button" })}
      className={`inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-accent px-4 font-medium text-white hover:bg-accent-hover disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}
