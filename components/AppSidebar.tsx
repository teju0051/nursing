"use client";

import type { ReactNode } from "react";
import Link from "next/link";

export const MGM_BRAND_LOGO_URL =
  "https://mgmmcha.org/images/logos/mgmlogo.png";

export type SidebarNavItem = {
  id: string;
  label: string;
  icon: ReactNode;
  count?: number | null;
  highlight?: boolean;
};

export type SidebarFooterLink = {
  href: string;
  label: string;
  icon: ReactNode;
  newTab?: boolean;
};

export default function AppSidebar({
  items,
  activeId,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  footerLinks = [],
  onLogout,
}: {
  items: SidebarNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  footerLinks?: SidebarFooterLink[];
  onLogout: () => void;
}) {
  function handleItemClick(id: string) {
    onSelect(id);
    onCloseMobile();
  }

  function renderNavButton(item: SidebarNavItem, isDesktopCollapsed: boolean) {
    const isActive = activeId === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleItemClick(item.id)}
        title={item.label}
        className={`relative flex min-h-[42px] w-full cursor-pointer items-center rounded-xl py-2.5 text-sm font-semibold transition ${
          isDesktopCollapsed ? "justify-center px-0" : "justify-between px-3.5"
        } ${
          isActive
            ? "bg-[#F4F0FF] text-[#6D28D9]"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {item.icon}
          {!isDesktopCollapsed && (
            <span className="truncate whitespace-nowrap">{item.label}</span>
          )}
        </div>

        {!isDesktopCollapsed &&
          item.count !== undefined &&
          item.count !== null && (
            <span
              className={`ml-2 shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                item.highlight
                  ? "bg-rose-600 text-white"
                  : isActive
                    ? "bg-[#7C3AED] text-white"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              {item.count}
            </span>
          )}

        {isDesktopCollapsed && item.highlight && (
          <span className="absolute top-2 right-3 h-2 w-2 rounded-full bg-rose-600" />
        )}
      </button>
    );
  }

  function renderSidebarInner(isMobile: boolean) {
    const isDesktopCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between overflow-hidden bg-white">
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Header: MGM Logo + "MGM Nursing" */}
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3.5">
            {!isDesktopCollapsed && (
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={MGM_BRAND_LOGO_URL}
                  alt="MGM Nursing Logo"
                  className="h-9 w-9 shrink-0 rounded-lg object-contain"
                />
                <span className="truncate text-sm font-extrabold tracking-tight text-slate-900">
                  MGM Nursing
                </span>
              </div>
            )}

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                ✕
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 ${
                  collapsed ? "mx-auto" : ""
                }`}
              >
                {collapsed ? (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="13 17 18 12 13 7" />
                    <polyline points="6 17 11 12 6 7" />
                  </svg>
                ) : (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="11 17 6 12 11 7" />
                    <polyline points="18 17 13 12 18 7" />
                  </svg>
                )}
              </button>
            )}
          </div>

          {/* Navigation: ALL items shown directly on Desktop, Tablet, and Mobile */}
          <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
            {items.map((item) => renderNavButton(item, isDesktopCollapsed))}
          </nav>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 space-y-2 border-t border-slate-100 p-3">
          {footerLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              target={link.newTab ? "_blank" : undefined}
              onClick={onCloseMobile}
              title={link.label}
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold whitespace-nowrap text-slate-800 transition hover:bg-slate-50"
            >
              {link.icon}
              {!isDesktopCollapsed && <span>{link.label}</span>}
            </Link>
          ))}

          <button
            type="button"
            onClick={onLogout}
            title="Logout"
            className="flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-3 py-2 text-xs font-semibold whitespace-nowrap text-white transition hover:bg-slate-800"
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {!isDesktopCollapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP & TABLET SIDEBAR */}
      <aside
        className={`hidden h-full shrink-0 border-r border-slate-200 bg-white transition-all duration-200 md:block ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* MOBILE DRAWER (Same full sidebar items as desktop) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}
    </>
  );
}
