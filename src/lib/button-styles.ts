import { cva } from "class-variance-authority";

export const linkButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full border text-sm font-medium whitespace-nowrap transition outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border-border/80 bg-surface/70 text-foreground hover:bg-surface-strong",
      },
      size: {
        sm: "h-9 px-4",
        lg: "h-11 px-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "sm",
    },
  }
);
