import {
  Globe,
  LayoutGrid,
  Link2,
  Menu,
  Rss,
  Server,
  UserRound,
} from "lucide-react";
import React from "react";
import { useNavigate, useLocation } from "react-router-dom";

import { BrandLogo } from "@/components/brand-logo";
import { siteConfig } from "@/config/site";
import { useRouteTransition } from "@/hooks/useRouteTransition";
import { useScrollTopOnPathChange } from "@/hooks/useScrollTopOnPathChange";
import { useI18n } from "@/i18n";
import { isAdmin } from "@/utils/auth";

interface TabItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

// The bar follows the landing → relay → subscription flow; settings and
// sharing are under 更多.
const adminTabItems: TabItem[] = [
  {
    path: "/dashboard",
    label: "概览",
    icon: <LayoutGrid className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/node",
    label: "服务器",
    icon: <Server className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/inbound",
    label: "节点",
    icon: <Globe className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/relay",
    label: "中转",
    icon: <Link2 className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/subscription",
    label: "订阅",
    icon: <Rss className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/profile",
    label: "更多",
    icon: <Menu className="h-5 w-5" strokeWidth={1.75} />,
  },
];

const userTabItems: TabItem[] = [
  {
    path: "/forward",
    label: "转发",
    icon: <Link2 className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/my-subscription",
    label: "订阅",
    icon: <Rss className="h-5 w-5" strokeWidth={1.75} />,
  },
  {
    path: "/profile",
    label: "我的",
    icon: <UserRound className="h-5 w-5" strokeWidth={1.75} />,
  },
];

export default function H5Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const admin = isAdmin();
  const { t } = useI18n();
  const tabItems = admin ? adminTabItems : userTabItems;

  useScrollTopOnPathChange();
  const transition = useRouteTransition();

  return (
    <div className="h5-shell flex flex-col min-h-screen bg-mesh-gradient">
      {/* 顶部导航栏：通透留白 + 精致液态徽章 */}
      <header className="h-14 safe-top flex-shrink-0 flex items-center justify-between px-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(15,23,42,0.06)] ring-1 ring-white/70 dark:bg-white/10 dark:ring-white/15">
            <BrandLogo size={18} />
          </span>
          <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
            {siteConfig.name}
          </h1>
        </div>

        <div className="flex items-center gap-2" />
      </header>

      {/* 主内容区域 */}
      {/* overflow-x: clip keeps a page sliding in from the side from adding
          a horizontal scrollbar, without breaking sticky bars inside. */}
      <main className="flex-1 overflow-x-clip">
        <div key={location.pathname} className={transition}>
          {children}
        </div>
      </main>

      {/* 给悬浮 Tabbar 腾出空间 */}
      <div aria-hidden className="h-[calc(5.25rem+var(--safe-area-bottom))]" />

      {/* 底部 iOS 26 液态玻璃悬浮胶囊 Tabbar */}
      <nav className="liquid-glass-tabbar fixed inset-x-3 bottom-[calc(0.625rem+var(--safe-area-bottom))] z-30 flex h-[3.875rem] items-center gap-1 rounded-[1.95rem] p-1.5">
        {tabItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (admin &&
              item.path === "/relay" &&
              ["/tunnel", "/forward"].includes(location.pathname)) ||
            (admin &&
              item.path === "/profile" &&
              ["/config", "/panel-sharing", "/user"].includes(
                location.pathname,
              ));

          return (
            <button
              key={item.path}
              className={`flex h-full min-w-0 flex-1 flex-col items-center justify-center rounded-full transition-all duration-200 active:scale-95 ${
                isActive
                  ? "bg-white/85 text-primary shadow-[0_2px_10px_-2px_rgba(15,23,42,0.1),inset_0_1px_0_rgba(255,255,255,0.95)] dark:bg-white/15 dark:text-primary dark:shadow-[0_3px_12px_-2px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)]"
                  : "text-default-500 hover:text-foreground"
              }`}
              onClick={() => navigate(item.path)}
            >
              <div className="mb-0.5 flex-shrink-0">{item.icon}</div>
              <span className="max-w-full truncate px-1 text-[10.5px] font-medium">
                {t(item.label)}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
