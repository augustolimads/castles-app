"use client";

import { Castle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Config } from "@/modules/config/ui";
import {
  DEFAULT_OPEN_SIDEBAR_GROUPS,
  navGroups,
  pinnedBottomItems,
  pinnedTopItems,
  type SidebarNavItem,
} from "../items";

const SIDEBAR_GROUPS_STORAGE_KEY = "sidebar-open-groups";

function isItemActive(pathname: string, url: string): boolean {
  const isExternal = url.startsWith("http");
  if (url === "/") return pathname === "/";
  return !isExternal && (pathname === url || pathname.startsWith(`${url}/`));
}

function findActiveGroupId(pathname: string): string | null {
  for (const group of navGroups) {
    if (group.items.some((item) => isItemActive(pathname, item.url))) {
      return group.id;
    }
  }
  return null;
}

function renderSidebarLink(item: SidebarNavItem, pathname: string) {
  const isExternal = item.url.startsWith("http");
  const isActive = isItemActive(pathname, item.url);

  return (
    <SidebarMenuItem key={item.title}>
      <SidebarMenuButton asChild isActive={isActive}>
        {isExternal ? (
          <a
            href={item.url}
            aria-disabled={item.isBlocked}
            target="_blank"
            rel="noreferrer"
          >
            <item.icon />
            <span>{item.title}</span>
          </a>
        ) : (
          <Link href={item.url} aria-disabled={item.isBlocked}>
            <item.icon />
            <span>{item.title}</span>
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const pathname = usePathname();

  const [openGroups, setOpenGroups] = useState<string[]>(() => {
    const activeGroup = findActiveGroupId(pathname);
    return activeGroup && !DEFAULT_OPEN_SIDEBAR_GROUPS.includes(activeGroup)
      ? [...DEFAULT_OPEN_SIDEBAR_GROUPS, activeGroup]
      : [...DEFAULT_OPEN_SIDEBAR_GROUPS];
  });

  // Restaurar preferência salva no navegador após hidratação
  useEffect(() => {
    const activeGroup = findActiveGroupId(pathname);
    try {
      const stored = localStorage.getItem(SIDEBAR_GROUPS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const validIds = new Set(navGroups.map((g) => g.id));
          const restored = parsed.filter(
            (id): id is string => typeof id === "string" && validIds.has(id),
          );
          if (activeGroup && !restored.includes(activeGroup)) {
            setOpenGroups([...restored, activeGroup]);
          } else {
            setOpenGroups(restored);
          }
          return;
        }
      }
    } catch {
      // ignore localStorage errors
    }

    if (activeGroup) {
      setOpenGroups((prev) =>
        prev.includes(activeGroup) ? prev : [...prev, activeGroup],
      );
    }
  }, [pathname]);

  const handleOpenGroupsChange = (next: string[]) => {
    setOpenGroups(next);
    try {
      localStorage.setItem(SIDEBAR_GROUPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore localStorage errors
    }
  };

  return (
    <Sidebar>
      <SidebarHeader className="px-3 py-3">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-sidebar to-sidebar px-3 py-2.5 transition-all hover:border-amber-500/40"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Castle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-black tracking-tight group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
              Castles & Crusades
            </h2>
            <p className="text-[11px] text-muted-foreground leading-tight">
              App Não-oficial
            </p>
          </div>
        </Link>
      </SidebarHeader>

      <div className="mx-3 border-t border-sidebar-border" />

      <SidebarContent className="gap-0">
        {/* Fixo no topo: Início */}
        <SidebarGroup className="pb-1">
          <SidebarGroupContent>
            <SidebarMenu>
              {pinnedTopItems.map((item) => renderSidebarLink(item, pathname))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Grupos em Accordion */}
        <SidebarGroup className="py-1">
          <SidebarGroupContent>
            <Accordion
              type="multiple"
              value={openGroups}
              onValueChange={handleOpenGroupsChange}
              className="space-y-1"
            >
              {navGroups.map((group) => {
                const GroupIcon = group.icon;
                const hasActiveChild = group.items.some((item) =>
                  isItemActive(pathname, item.url),
                );
                const isOpen = openGroups.includes(group.id);

                return (
                  <AccordionItem
                    key={group.id}
                    value={group.id}
                    className="border-none"
                  >
                    <AccordionTrigger
                      className={cn(
                        "rounded-md px-2 py-2 text-xs font-semibold tracking-wide text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground hover:no-underline cursor-pointer",
                        hasActiveChild && "text-sidebar-foreground font-bold",
                      )}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <GroupIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        <span className="truncate">{group.title}</span>
                        {hasActiveChild && !isOpen && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-primary shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-1 pt-0.5">
                      <SidebarMenu className="ml-2.5 border-l border-sidebar-border/80 pl-2">
                        {group.items.map((item) =>
                          renderSidebarLink(item, pathname),
                        )}
                      </SidebarMenu>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Fixo no final: Configurações */}
        <SidebarGroup className="mt-auto pt-1">
          <div className="mx-1 mb-2 border-t border-sidebar-border/70" />
          <SidebarGroupContent>
            <SidebarMenu>
              {pinnedBottomItems.map((item) =>
                renderSidebarLink(item, pathname),
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <div className="mx-3 border-t border-sidebar-border" />
      <SidebarFooter>
        <div className="flex items-center justify-center gap-2 p-2">
          <Config.SyncStatusButton />
          <Config.AuthMenu />
          <Config.ThemeSelector />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
