"use client";

import { AppHeader, AppHeaderMenuButton, ProjectLinks } from "@nocoo/basalt/components/app-header";
import {
  AppMain,
  AppShell as BasaltAppShell,
  AppSkipLink,
} from "@nocoo/basalt/components/app-shell";
import { ContentIsland, SidebarDrawer, SidebarProvider } from "@nocoo/basalt/components/sidebar";
import { Toaster } from "@nocoo/basalt/components/toast";
import { TooltipProvider } from "@nocoo/basalt/components/tooltip";
import { LinkProvider } from "@nocoo/basalt/providers/link";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { getPageBreadcrumbs } from "@/lib/page-navigation";

import { MobileNavProvider, useMobileNav } from "./mobile-nav-context";
import { Sidebar, SIDEBAR_COLLAPSED_KEY } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

interface AppShellProps {
  children: React.ReactNode;
}

function NextLinkAdapter({
  href,
  className,
  children,
  ...props
}: {
  href: string;
  className?: string;
  children?: React.ReactNode;
}) {
  if (
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("//") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("/cdn-cgi/")
  ) {
    return (
      <a href={href} className={className} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} {...props}>
      {children}
    </Link>
  );
}

function AppShellInner({ children }: AppShellProps) {
  const { mobileOpen, setMobileOpen } = useMobileNav();
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);

  // Close mobile sidebar on route change. Reference pathname in the body so
  // Biome useExhaustiveDependencies keeps it as a real dependency (setMobileOpen
  // alone is stable and would never re-run after navigation).
  useEffect(() => {
    void pathname;
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  const breadcrumbs = [{ label: "Home", href: "/" }, ...getPageBreadcrumbs(pathname)];

  return (
    <TooltipProvider delayDuration={0}>
      <LinkProvider render={NextLinkAdapter}>
        <BasaltAppShell>
          <AppSkipLink href="#main-content">Skip to content</AppSkipLink>

          <div className="hidden md:flex">
            <SidebarProvider storageKey={SIDEBAR_COLLAPSED_KEY} defaultWidth={260}>
              <Sidebar ariaLabel="Main navigation" />
            </SidebarProvider>
          </div>

          <SidebarDrawer
            id="mobile-navigation-drawer"
            open={mobileOpen}
            onOpenChange={setMobileOpen}
            returnFocusRef={menuButton}
            title="Navigation"
            description="Browse Gecko dashboard pages"
          >
            <Sidebar
              ariaLabel="Navigation"
              variant="mobile"
              onNavigate={() => setMobileOpen(false)}
              onDismiss={() => setMobileOpen(false)}
            />
          </SidebarDrawer>

          <AppMain>
            <AppHeader
              titleAs="span"
              leading={
                <AppHeaderMenuButton
                  ref={menuButton}
                  className="md:hidden"
                  label="Open navigation menu"
                  aria-expanded={mobileOpen}
                  aria-haspopup="dialog"
                  aria-controls={mobileOpen ? "mobile-navigation-drawer" : undefined}
                  onClick={() => {
                    menuButton.current?.focus();
                    setMobileOpen(true);
                  }}
                />
              }
              breadcrumbs={breadcrumbs}
              breadcrumbsLabel="Breadcrumb"
              actions={
                <>
                  <ProjectLinks github="nocoo/gecko" hexly="gecko" name="Gecko" />
                  <ThemeToggle aria-label="Toggle theme" />
                </>
              }
            />

            <ContentIsland>{children}</ContentIsland>
          </AppMain>
        </BasaltAppShell>
        <Toaster />
      </LinkProvider>
    </TooltipProvider>
  );
}

export function AppShell({ children }: AppShellProps) {
  return (
    <MobileNavProvider>
      <AppShellInner>{children}</AppShellInner>
    </MobileNavProvider>
  );
}
