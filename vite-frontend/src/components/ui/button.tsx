import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform,opacity,filter] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "liquid-btn-primary",
        destructive:
          "bg-danger text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_4px_14px_-4px_rgba(255,59,48,0.45)] hover:brightness-105",
        outline:
          "border border-[var(--lg-border)] bg-white/65 text-foreground backdrop-blur-md shadow-[inset_0_1px_0_var(--lg-highlight),0_2px_8px_-3px_rgba(15,23,42,0.06)] hover:bg-white/85 dark:bg-white/[0.06] dark:hover:bg-white/[0.11]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:opacity-92",
        ghost:
          "hover:bg-white/55 hover:text-foreground dark:hover:bg-white/[0.08]",
        link: "text-primary underline-offset-4 hover:underline",
        light:
          "bg-transparent hover:bg-white/55 dark:hover:bg-white/[0.08]",
        flat: "bg-white/60 text-foreground backdrop-blur-sm border border-[var(--lg-border-hairline)] shadow-[inset_0_1px_0_var(--lg-highlight)] hover:bg-white/85 dark:bg-white/[0.07] dark:hover:bg-white/[0.12]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-xl px-3 text-xs",
        lg: "h-10 rounded-xl px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ asChild = false, className, size, variant, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ className, size, variant }))}
        data-slot="button"
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

export { Button, buttonVariants };
