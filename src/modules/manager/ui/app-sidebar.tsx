"use client";

import { Castle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
import { Config } from "@/modules/config/ui";
import { items } from "../items";

export function AppSidebar() {
  const pathname = usePathname();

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
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const isExternal = item.url.startsWith("http");
                const isActive =
                  item.url === "/"
                    ? pathname === "/"
                    : !isExternal &&
                      (pathname === item.url ||
                        pathname.startsWith(`${item.url}/`));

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
              })}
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
