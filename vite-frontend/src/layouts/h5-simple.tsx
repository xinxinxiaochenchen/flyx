import React from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/shadcn-bridge/heroui/button";
import { BackIcon } from "@/components/icons";
import { BrandLogo } from "@/components/brand-logo";
import { siteConfig } from "@/config/site";
import { useRouteTransition } from "@/hooks/useRouteTransition";
import { useScrollTopOnPathChange } from "@/hooks/useScrollTopOnPathChange";
import { useI18n } from "@/i18n";

export default function H5SimpleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();

  useScrollTopOnPathChange();
  const { pathname } = useLocation();
  const transition = useRouteTransition();

  const handleBack = () => {
    navigate("/profile");
  };

  return (
    <div className="h5-shell flex flex-col min-h-screen bg-mesh-gradient">
      {/* 顶部导航栏 */}
      <header className="h-14 safe-top flex-shrink-0 flex items-center justify-between px-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <Button
            isIconOnly
            aria-label={t("返回")}
            className="liquid-glass rounded-full"
            size="sm"
            variant="light"
            onPress={handleBack}
          >
            <BackIcon className="w-5 h-5" />
          </Button>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-white/70 dark:bg-white/10 dark:ring-white/15">
            <BrandLogo size={18} />
          </span>
          <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
            {siteConfig.name}
          </h1>
        </div>

        <div className="flex items-center gap-2" />
      </header>

      {/* 主内容区域 */}
      <main className="flex-1 overflow-x-clip pb-0">
        <div key={pathname} className={transition}>
          {children}
        </div>
      </main>
    </div>
  );
}
