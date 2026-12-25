import * as React from "react";
import { Loader2Icon } from "lucide-react";

import { Button as BaseButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeroButtonColor =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger";
type HeroButtonVariant =
  | "solid"
  | "light"
  | "flat"
  | "ghost"
  | "bordered"
  | "shadow";
type HeroButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  color?: HeroButtonColor;
  endContent?: React.ReactNode;
  isIconOnly?: boolean;
  isLoading?: boolean;
  onPress?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  size?: HeroButtonSize;
  startContent?: React.ReactNode;
  variant?: HeroButtonVariant;
}

function mapVariant(
  color: HeroButtonColor,
  variant: HeroButtonVariant,
):
  | "default"
  | "destructive"
  | "secondary"
  | "outline"
  | "ghost"
  | "light"
  | "flat" {
  if (variant === "bordered") {
    return "outline";
  }
  if (variant === "ghost") {
    return "ghost";
  }
  if (variant === "light") {
    return "light";
  }
  if (variant === "flat") {
    return "flat";
  }
  if (color === "danger") {
    return "destructive";
  }
  if (color === "secondary") {
    return "secondary";
  }

  return "default";
}

function mapSize(
  size: HeroButtonSize,
  isIconOnly: boolean,
): "default" | "sm" | "lg" | "icon" {
  if (isIconOnly) {
    return "icon";
  }
  if (size === "sm") {
    return "sm";
  }
  if (size === "lg") {
    return "lg";
  }

  return "default";
}

function mapIconOnlySizeClass(
  size: HeroButtonSize,
  isIconOnly: boolean,
): string {
  if (!isIconOnly) {
    return "";
  }
  if (size === "sm") {
    return "h-8 w-8 p-0";
  }
  if (size === "lg") {
    return "h-10 w-10 p-0";
  }

  return "p-0";
}

const solidColorClassMap: Partial<Record<HeroButtonColor, string>> = {
  default:
    "border border-[var(--lg-border)] bg-white/75 text-foreground backdrop-blur-md shadow-[inset_0_1px_0_var(--lg-highlight),0_2px_8px_-3px_rgba(15,23,42,0.06)] hover:bg-white/95 dark:bg-white/10 dark:text-foreground dark:hover:bg-white/16",
  success:
    "bg-success/15 dark:bg-success/20 text-success-700 dark:text-success-400 hover:bg-success/25 dark:hover:bg-success/30",
  warning:
    "bg-warning/15 dark:bg-warning/20 text-warning-700 dark:text-warning-400 hover:bg-warning/25 dark:hover:bg-warning/30",
};

const borderedColorClassMap: Record<HeroButtonColor, string> = {
  default:
    "border-[var(--lg-border)] bg-white/65 text-foreground backdrop-blur-md shadow-[inset_0_1px_0_var(--lg-highlight)] hover:bg-white/90 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]",
  primary:
    "border-primary/45 bg-primary/[0.06] text-primary backdrop-blur-sm hover:bg-primary/12 dark:border-primary/45 dark:text-primary-300 dark:hover:bg-primary/18",
  secondary:
    "border-secondary/40 bg-white/50 text-secondary backdrop-blur-sm hover:bg-white/75 dark:border-secondary-500/50 dark:bg-white/[0.05] dark:text-secondary-300 dark:hover:bg-white/[0.10]",
  success:
    "border-success/45 bg-success/[0.06] text-success-700 hover:bg-success/12 dark:border-success/45 dark:text-success-300 dark:hover:bg-success/18",
  warning:
    "border-warning/45 bg-warning/[0.06] text-warning-700 hover:bg-warning/12 dark:border-warning/45 dark:text-warning-300 dark:hover:bg-warning/18",
  danger:
    "border-danger/45 bg-danger/[0.06] text-danger hover:bg-danger/12 dark:border-danger/45 dark:text-danger-300 dark:hover:bg-danger/18",
};

const lightColorClassMap: Record<HeroButtonColor, string> = {
  default:
    "text-default-700 hover:bg-white/60 dark:text-default-700 dark:hover:bg-white/[0.08]",
  primary:
    "text-primary hover:bg-primary/10 dark:text-primary-300 dark:hover:bg-primary/15",
  secondary:
    "text-secondary hover:bg-white/60 dark:text-secondary-300 dark:hover:bg-white/[0.08]",
  success:
    "text-success hover:bg-success/10 dark:text-success-300 dark:hover:bg-success/15",
  warning:
    "text-warning-700 hover:bg-warning/10 dark:text-warning-300 dark:hover:bg-warning/15",
  danger:
    "text-danger hover:bg-danger/10 dark:text-danger-300 dark:hover:bg-danger/15",
};

const flatColorClassMap: Record<HeroButtonColor, string> = {
  default:
    "border border-[var(--lg-border-hairline)] bg-white/60 text-default-700 backdrop-blur-sm shadow-[inset_0_1px_0_var(--lg-highlight)] hover:bg-white/85 dark:bg-white/[0.08] dark:text-default-800 dark:hover:bg-white/[0.14]",
  primary:
    "bg-primary/12 dark:bg-primary/20 text-primary-700 dark:text-primary-300 hover:bg-primary/20 dark:hover:bg-primary/30",
  secondary:
    "bg-secondary/10 dark:bg-secondary/20 text-secondary-700 dark:text-secondary-300 hover:bg-secondary/20 dark:hover:bg-secondary/30",
  success:
    "bg-success/12 dark:bg-success/20 text-success-700 dark:text-success-300 hover:bg-success/20 dark:hover:bg-success/30",
  warning:
    "bg-warning/12 dark:bg-warning/20 text-warning-700 dark:text-warning-300 hover:bg-warning/20 dark:hover:bg-warning/30",
  danger:
    "bg-danger/12 dark:bg-danger/20 text-danger-700 dark:text-danger-300 hover:bg-danger/20 dark:hover:bg-danger/30",
};

// Flat design: the "shadow" variant renders like "solid".
const shadowColorClassMap: Record<HeroButtonColor, string> = {
  default: "",
  primary: "",
  secondary: "",
  success: "",
  warning: "",
  danger: "",
};

function mapColorClass(
  color: HeroButtonColor,
  variant: HeroButtonVariant,
): string {
  if (variant === "bordered") {
    return borderedColorClassMap[color];
  }
  if (variant === "light") {
    return lightColorClassMap[color];
  }
  if (variant === "flat") {
    return flatColorClassMap[color];
  }
  if (variant === "solid" || variant === "shadow") {
    return solidColorClassMap[color] ?? "";
  }

  return "";
}

function mapShadowClass(
  color: HeroButtonColor,
  variant: HeroButtonVariant,
): string {
  if (variant !== "shadow") {
    return "";
  }

  return shadowColorClassMap[color];
}

export const Button = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & {
    isDisabled?: boolean;
  }
>(
  (
    {
      children,
      className,
      color = "default",
      disabled,
      endContent,
      isIconOnly = false,
      isLoading = false,
      isDisabled,
      onClick,
      onPress,
      size = "md",
      startContent,
      type = "button",
      variant = "solid",
      ...props
    },
    ref,
  ) => {
    const resolvedVariant = mapVariant(color, variant);
    const resolvedSize = mapSize(size, isIconOnly);
    const resolvedDisabled = Boolean(disabled || isDisabled || isLoading);
    const resolvedColorClass = mapColorClass(color, variant);
    const resolvedShadowClass = mapShadowClass(color, variant);

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      onPress?.(event);
    };

    return (
      <BaseButton
        ref={ref}
        className={cn(
          mapIconOnlySizeClass(size, isIconOnly),
          resolvedColorClass,
          resolvedShadowClass,
          className,
        )}
        disabled={resolvedDisabled}
        size={resolvedSize}
        type={type}
        variant={resolvedVariant}
        onClick={handleClick}
        {...props}
      >
        {isLoading ? (
          <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
        ) : null}
        {startContent}
        {isIconOnly ? null : children}
        {isIconOnly ? children : null}
        {endContent}
      </BaseButton>
    );
  },
);

Button.displayName = "HeroBridgeButton";
