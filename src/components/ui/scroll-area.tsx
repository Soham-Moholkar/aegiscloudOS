"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

const ScrollArea = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "relative overflow-auto overscroll-contain [scrollbar-color:rgba(143,170,196,0.34)_transparent] [scrollbar-width:thin]",
      className,
    )}
    {...props}
  />
));
ScrollArea.displayName = "ScrollArea";

export { ScrollArea };
