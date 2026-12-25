import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronsLeft,
  ChevronsRight,
  Globe,
  LayoutGrid,
  Link2,
  LogOut,
  Menu,
  Moon,
  Rss,
  Server,
  Settings,
  Share2,
  Sun,
  UserRound,
  Users,
} from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { LanguageToggle } from "@/components/language-toggle";
import { VersionFooter } from "@/components/version-footer";
import { useI18n } from "@/i18n";
import { useThemeContext } from "@/themes/context";
import { isAdmin } from "@/utils/auth";
import { safeLogout } from "@/utils/logout";
import { siteConfig } from "@/config/site";
import { useMobileBreakpoint } from "@/hooks/useMobileBreakpoint";

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  // Menu heading shown above this item.
  section?: string;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem("sidebar_collapsed") === "true",
  );
  const isMobile = useMobileBreakpoint();
  const collapsed = !isMobile && isCollapsed;
  const admin = isAdmin();
  const { effectiveMode, setMode } = useThemeContext();
  const { t } = useI18n();
  const isDark = effectiveMode === "dark";

  // 菜单项按 线路 / 分发 / 系统 分组；普通用户只看到转发与我的订阅
  const menuItems: MenuItem[] = admin
    ? [
        {
          path: "/dashboard",
          label: t("概览"),
          icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/node",
          section: t("线路"),
          label: t("服务器"),
          icon: <Server className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/inbound",
          label: t("节点"),
          icon: <Globe className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/relay",
          label: t("中转"),
          icon: <Link2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/subscription",
          section: t("分发"),
          label: t("订阅"),
          icon: <Rss className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/user",
          label: t("用户"),
          icon: <Users className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/panel-sharing",
          section: t("系统"),
          label: t("共享"),
          icon: <Share2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/config",
          label: t("设置"),
          icon: <Settings className="h-4 w-4" strokeWidth={1.75} />,
        },
      ]
    : [
        {
          path: "/forward",
          label: t("转发"),
          icon: <Link2 className="h-4 w-4" strokeWidth={1.75} />,
        },
        {
          path: "/my-subscription",
          label: t("我的订阅"),
          icon: <Rss className="h-4 w-4" strokeWidth={1.75} />,
        },
      ];

  useEffect(() => {
    if (!isMobile) {
      setMobileMenuVisible(false);
    }
  }, [isMobile]);

  useEffect(() => {
    if (!isMobile || !mobileMenuVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuVisible(false);
      }
    };
    const prevOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isMobile, mobileMenuVisible]);

  // The layout now stays mounted across pages: start each page at the top
  // and with the mobile menu closed, as a fresh layout did.
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    setMobileMenuVisible(false);
  }, [location.pathname]);

  // Sliding active highlight in the desktop sidebar nav.
  const navListRef = useRef<HTMLUListElement>(null);
  const [navPill, setNavPill] = useState<{ y: number; h: number } | null>(null);
  const [navMoving, setNavMoving] = useState(false);
  const lastNavPath = useRef(location.pathname);

  useLayoutEffect(() => {
    const list = navListRef.current;

    if (!list) return;
    const place = () => {
      const active = list.querySelector<HTMLElement>('[aria-current="page"]');

      if (!active) {
        setNavPill(null);

        return;
      }
      const listRect = list.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();

      setNavPill({
        y: activeRect.top - listRect.top,
        h: activeRect.height,
      });
    };

    place();
    const ro = new ResizeObserver(place);

    ro.observe(list);

    return () => ro.disconnect();
  }, [location.pathname, collapsed, admin]);

  useLayoutEffect(() => {
    if (lastNavPath.current === location.pathname) return;
    lastNavPath.current = location.pathname;
    setNavMoving(true);
  }, [location.pathname]);

  // 退出登录
  const handleLogout = () => {
    safeLogout();
  };

  // 切换移动端菜单
  const toggleMobileMenu = () => {
    setMobileMenuVisible(!mobileMenuVisible);
  };

  // 隐藏移动端菜单
  const hideMobileMenu = () => {
    setMobileMenuVisible(false);
  };

  // 切换折叠状态
  const toggleCollapse = () => {
    const newCollapsed = !isCollapsed;

    setIsCollapsed(newCollapsed);
    localStorage.setItem("sidebar_collapsed", newCollapsed.toString());
  };

  // 菜单点击处理
  const handleMenuClick = (path: string) => {
    navigate(path);
    if (isMobile) {
      hideMobileMenu();
    }
  };

  return (
    <div
      className={`desktop-shell flex bg-transparent ${isMobile ? "min-h-screen" : "h-screen overflow-hidden"}`}
    >
      {/* 移动端遮罩层 */}
      {isMobile && mobileMenuVisible && (
        <button
          aria-label={t("关闭菜单")}
          className="fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-md animate-in fade-in-0 duration-200 dark:bg-black/55"
          type="button"
          onClick={hideMobileMenu}
        />
      )}

      {/* 左侧悬浮液态玻璃菜单栏 */}
      <aside
        className={`
        ${
          isMobile
            ? "fixed top-2 bottom-2 left-2 rounded-[22px]"
            : "relative my-3 ml-3 h-[calc(100%-1.5rem)] rounded-[22px]"
        }
        ${isMobile && !mobileMenuVisible ? "-translate-x-[calc(100%+1rem)]" : "translate-x-0"}
        ${isMobile ? "w-64" : collapsed ? "w-[4.5rem]" : "w-60"}
        liquid-glass-sidebar z-50 flex flex-shrink-0 flex-col
        transition-[width,transform] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)]`}
      >
        {/* Logo 区域 */}
        <div
          className={`flex h-16 items-center overflow-hidden whitespace-nowrap ${collapsed ? "justify-center px-0" : "px-5"}`}
        >
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_rgba(15,23,42,0.06)] ring-1 ring-white/70 dark:bg-white/10 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] dark:ring-white/15">
            <BrandLogo className="h-5 w-5 flex-shrink-0" size={20} />
          </span>
          {!collapsed && (
            <span className="ml-3 truncate text-[15px] font-semibold tracking-tight text-foreground">
              {siteConfig.name}
            </span>
          )}
        </div>

        {/* 菜单导航 */}
        <nav
          className="sidebar-nav flex-1 overflow-y-auto overflow-x-hidden px-3 pb-2 scrollbar-hide"
          data-indicator={
            navPill ? (navMoving ? "moving" : "ready") : undefined
          }
        >
          <ul ref={navListRef} className="relative space-y-1">
            {navPill && (
              <span
                aria-hidden
                className="sidebar-active-indicator"
                style={{
                  height: navPill.h,
                  transform: `translateY(${navPill.y}px)`,
                }}
              />
            )}
            {menuItems.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (admin &&
                  item.path === "/relay" &&
                  ["/tunnel", "/forward"].includes(location.pathname));

              return (
                <li key={item.path} className="relative z-10">
                  {item.section &&
                    (collapsed ? (
                      <div className="mx-2 my-2.5 border-t border-divider" />
                    ) : (
                      <div className="px-2.5 pb-1 pt-4 text-[11px] font-medium tracking-wider text-default-400">
                        {item.section}
                      </div>
                    ))}
                  <button
                    aria-current={isActive ? "page" : undefined}
                    className={`flex h-9 w-full items-center rounded-xl text-left text-[13.5px] transition-[color,background-color,transform] duration-150 active:scale-[0.98] ${collapsed ? "justify-center" : "gap-2.5 px-3"} ${
                      isActive
                        ? `${navPill ? "" : "bg-white/80 dark:bg-white/12 "}font-medium text-foreground`
                        : "text-default-500 hover:bg-white/50 hover:text-foreground dark:hover:bg-white/[0.06]"
                    }`}
                    title={collapsed ? item.label : undefined}
                    type="button"
                    onClick={() => handleMenuClick(item.path)}
                  >
                    <span
                      className={`flex h-4 w-4 flex-shrink-0 items-center justify-center transition-colors ${
                        isActive ? "text-primary" : ""
                      }`}
                    >
                      {item.icon}
                    </span>
                    {!collapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* 底部：账号、退出、语言、主题、版本和折叠 */}
        <div className="mt-auto flex flex-shrink-0 flex-col gap-1 overflow-hidden whitespace-nowrap border-t border-divider px-3 py-3">
          {!isMobile &&
            [
              // Password, passkeys and GitHub live on the account page.
              {
                key: "account",
                label: t("账户与登录"),
                icon: UserRound,
                active: location.pathname === "/profile",
                onPress: () => navigate("/profile"),
              },
              {
                key: "logout",
                label: t("退出登录"),
                icon: LogOut,
                active: false,
                onPress: handleLogout,
              },
            ].map((a) => (
              <button
                key={a.key}
                className={`flex h-8.5 items-center rounded-xl text-[13px] transition-[color,background-color,transform] duration-150 active:scale-[0.98] ${collapsed ? "justify-center" : "gap-2.5 px-3"} ${
                  a.active
                    ? "bg-white/85 font-medium text-foreground shadow-xs ring-1 ring-white/70 dark:bg-white/12 dark:ring-white/15"
                    : "text-default-500 hover:bg-white/50 hover:text-foreground dark:hover:bg-white/[0.06]"
                }`}
                title={a.label}
                type="button"
                onClick={a.onPress}
              >
                <a.icon
                  className={`h-4 w-4 shrink-0 ${a.active ? "text-primary" : ""}`}
                  strokeWidth={1.75}
                />
                {!collapsed && <span>{a.label}</span>}
              </button>
            ))}
          <div
            className={`mt-1.5 flex items-center ${collapsed ? "flex-col gap-1" : "justify-between gap-2 pl-2.5"}`}
          >
            {!collapsed && (
              <VersionFooter
                containerClassName="min-w-0"
                poweredClassName="hidden"
                updateBadgeClassName="ml-1.5 text-primary"
                version={siteConfig.version}
                versionClassName="truncate text-xs text-default-400"
              />
            )}
            <div
              className={`flex items-center ${collapsed ? "w-full flex-col gap-1" : "gap-1"}`}
            >
              <LanguageToggle
                className={collapsed ? "h-8 w-full rounded-xl" : "rounded-lg"}
                variant="icon"
              />
              <button
                aria-label={isDark ? t("切换到浅色模式") : t("切换到深色模式")}
                className={`flex flex-shrink-0 items-center justify-center text-default-400 transition-[color,background-color,transform] duration-150 hover:bg-white/60 hover:text-foreground active:scale-90 dark:hover:bg-white/10 ${collapsed ? "h-8 w-full rounded-xl" : "h-7 w-7 rounded-lg"}`}
                title={isDark ? t("切换到浅色模式") : t("切换到深色模式")}
                type="button"
                onClick={() => setMode(isDark ? "light" : "dark")}
              >
                {isDark ? (
                  <Sun className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Moon className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
              {!isMobile && (
                <button
                  aria-label={collapsed ? t("展开菜单") : t("收起菜单")}
                  className={`flex flex-shrink-0 items-center justify-center text-default-400 transition-[color,background-color,transform] duration-150 hover:bg-white/60 hover:text-foreground active:scale-90 dark:hover:bg-white/10 ${collapsed ? "h-8 w-full rounded-xl" : "h-7 w-7 rounded-lg"}`}
                  title={collapsed ? t("展开菜单") : t("收起菜单")}
                  type="button"
                  onClick={toggleCollapse}
                >
                  {collapsed ? (
                    <ChevronsRight className="h-4 w-4" />
                  ) : (
                    <ChevronsLeft className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* 主内容区域 */}
      <div
        className={`relative flex flex-1 flex-col ${isMobile ? "min-h-0" : "h-full overflow-hidden"}`}
      >
        {isMobile && (
          <header className="liquid-glass sticky top-0 z-30 mx-2 mt-2 flex h-12 items-center gap-2.5 rounded-2xl px-3">
            <button
              aria-label={t("打开菜单")}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-foreground transition-all hover:bg-white/60 active:scale-95 dark:hover:bg-white/10"
              type="button"
              onClick={toggleMobileMenu}
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <BrandLogo className="h-5 w-5" size={20} />
            <span className="text-sm font-semibold tracking-tight">
              {siteConfig.name}
            </span>
          </header>
        )}

        <main
          ref={mainRef}
          className="admin-canvas flex-1 overflow-y-auto desktop-scrollbar"
        >
          <div
            key={location.pathname}
            className="desktop-page-enter mx-auto min-h-full w-full max-w-6xl"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
