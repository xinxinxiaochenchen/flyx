import * as React from "react";
import { useHref, useNavigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import { HeroUIProvider } from "@/shadcn-bridge/heroui/system";
import { ThemeProvider } from "@/components/theme-provider";

export interface ProvidersProps {
  children: React.ReactNode;
}

export function Provider({ children }: ProvidersProps) {
  const navigate = useNavigate();

  return (
    <HeroUIProvider navigate={navigate} useHref={useHref}>
      <ThemeProvider>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            duration: 2400,
            style: {
              background: "var(--toaster-bg)",
              color: "var(--foreground)",
              border: "1px solid var(--lg-border)",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              borderRadius: "16px",
              padding: "10px 16px",
              boxShadow:
                "inset 0 1px 0 0 var(--lg-highlight), var(--lg-shadow-float)",
              fontSize: "13.5px",
              fontWeight: 500,
            },
          }}
        />
      </ThemeProvider>
    </HeroUIProvider>
  );
}
