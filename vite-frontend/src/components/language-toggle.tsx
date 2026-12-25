import { Languages } from "lucide-react";

import { useI18n, type Locale } from "@/i18n";
import { cn } from "@/lib/utils";

interface LanguageToggleProps {
  /**
   * - `icon`: compact 28x28 button for desktop sidebar footer
   * - `pill`: floating pill button with globe/languages icon (e.g. login page)
   * - `segmented`: two-option segmented control for Settings page
   */
  variant?: "icon" | "pill" | "segmented";
  className?: string;
}

const OPTIONS: Array<{ value: Locale; label: string }> = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en-US", label: "English" },
];

export function LanguageToggle({
  variant = "icon",
  className = "",
}: LanguageToggleProps) {
  const { locale, isEn, setLocale, toggleLocale } = useI18n();

  if (variant === "segmented") {
    return (
      <div
        className={cn(
          "liquid-glass-pill inline-flex gap-1 rounded-xl p-1",
          className,
        )}
        role="group"
      >
        {OPTIONS.map((opt) => {
          const active = locale === opt.value;

          return (
            <button
              key={opt.value}
              aria-pressed={active}
              className={`rounded-lg px-3.5 py-1.5 text-sm transition-all duration-150 active:scale-[0.98] ${
                active
                  ? "bg-white/90 font-medium text-foreground shadow-[0_2px_8px_-2px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] dark:bg-white/15 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  : "text-default-500 hover:text-foreground"
              }`}
              type="button"
              onClick={() => setLocale(opt.value)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <button
        aria-label={isEn ? "切换到中文" : "Switch to English"}
        className={cn(
          "liquid-glass inline-flex h-8.5 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-default-700 transition-all duration-150 hover:border-[var(--lg-border-strong)] hover:text-foreground active:scale-95",
          className,
        )}
        title={isEn ? "切换到中文" : "Switch to English"}
        type="button"
        onClick={toggleLocale}
      >
        <Languages className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>{isEn ? "中文" : "EN"}</span>
      </button>
    );
  }

  return (
    <button
      aria-label={isEn ? "切换到中文" : "Switch to English"}
      className={cn(
        "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold tracking-tight text-default-400 transition-[color,background-color,transform] duration-150 hover:bg-white/60 hover:text-foreground active:scale-90 dark:hover:bg-white/10",
        className,
      )}
      title={isEn ? "切换到中文" : "Switch to English"}
      type="button"
      onClick={toggleLocale}
    >
      {isEn ? "中" : "EN"}
    </button>
  );
}
