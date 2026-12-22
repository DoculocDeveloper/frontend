import { useState, type ComponentType } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Building2,
  ChevronRight,
  ClipboardList,
  FileClock,
  LayoutDashboard,
  MessageSquareWarning,
  PlusCircle,
  Settings,
  Users,
  Wallet,
} from "lucide-react";

import doculocLogo from "@/assets/logo.svg";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { initials } from "@/lib/format";
import { useAuth } from "@/hooks/use-auth";
import { getRoleBasePath, normalizeRole } from "@/types/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getUnreadApplicationsCount } from "@/services/rental-applications";

type NavItem = {
  title: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  subItems?: NavItem[];
};

const adminItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
    subItems: [
      {
        title: "Contratos",
        href: "/admin/contratos",
        icon: FileClock,
        subItems: [
          {
            title: "Relatórios",
            href: "/admin/contratos/relatorios",
            icon: BarChart3,
          },
        ],
      },
      { title: "Financeiro", href: "/admin/financeiro", icon: Wallet },
      { title: "Relatórios", href: "/admin/relatorios", icon: BarChart3 },
    ],
  },
  {
    title: "Todas as consultas",
    href: "/admin/consultas",
    icon: ClipboardList,
  },
  {
    title: "Contestadas",
    href: "/admin/contestacoes",
    icon: MessageSquareWarning,
  },
  { title: "Imobiliárias", href: "/admin/imobiliarias", icon: Building2 },
  { title: "Usuários", href: "/admin/usuarios", icon: Users },
];

const realEstateItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/real_estate/dashboard",
    icon: LayoutDashboard,
    subItems: [
      {
        title: "Contratos",
        href: "/real_estate/contratos",
        icon: FileClock,
        subItems: [
          {
            title: "Relatórios",
            href: "/real_estate/contratos/relatorios",
            icon: BarChart3,
          },
        ],
      },
      { title: "Financeiro", href: "/real_estate/financeiro", icon: Wallet },
    ],
  },
  {
    title: "Nova consulta",
    href: "/real_estate/nova-consulta",
    icon: PlusCircle,
  },
  {
    title: "Minhas consultas",
    href: "/real_estate/consultas",
    icon: ClipboardList,
  },
  {
    title: "Configurações",
    href: "/real_estate/configuracoes",
    icon: Settings,
  },
];

const sellerItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/real_estate/dashboard",
    icon: LayoutDashboard,
    subItems: [
      {
        title: "Contratos",
        href: "/real_estate/contratos",
        icon: FileClock,
        subItems: [
          {
            title: "Relatórios",
            href: "/real_estate/contratos/relatorios",
            icon: BarChart3,
          },
        ],
      },
      { title: "Financeiro", href: "/real_estate/financeiro", icon: Wallet },
    ],
  },
  {
    title: "Minhas consultas",
    href: "/real_estate/consultas",
    icon: ClipboardList,
  },
];

function isActivePath(pathname: string, href: string, hasSubItems = false) {
  if (href.endsWith("dashboard") || hasSubItems) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar() {
  const { session } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const location = useLocation();
  const role = normalizeRole(session?.user.role);
  const basePath = getRoleBasePath(role);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});

  const { data: unreadData } = useQuery({
    queryKey: ["unread-applications-count"],
    queryFn: getUnreadApplicationsCount,
    enabled: role === "ADMIN",
    refetchInterval: 30000,
    staleTime: 15000,
  });

  const unreadCount = role === "ADMIN" ? (unreadData?.count ?? 0) : 0;

  const items =
    role === "ADMIN"
      ? adminItems
      : role === "SELLER"
        ? sellerItems
        : realEstateItems;

  const companyName =
    session?.user.realEstateProfile?.name ?? session?.user.realEstate?.name;
  const displayName =
    role === "SELLER"
      ? session?.user.name ?? "Vendedor"
      : companyName ?? session?.user.name ?? "Doculoc";
  const subName =
    role === "SELLER" && companyName
      ? companyName
      : session?.user.email;

  function closeMobileNav() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <Sidebar variant="floating" className="border-none">
      <SidebarHeader>
        <Link
          to={`${basePath}/dashboard`}
          onClick={closeMobileNav}
          className="flex min-w-0 flex-col gap-2 p-4"
        >
          <img src={doculocLogo} className="w-36 max-w-full" alt="Doculoc" />
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Garantia Locatícia
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(location.pathname, item.href);
                const isConsultasItem = item.href === "/admin/consultas";
                const showUnreadBadge = isConsultasItem && unreadCount > 0;
                const hasSubItems = Boolean(item.subItems?.length);
                const isSubOpen = openMenus[item.href] ?? false;

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={
                        showUnreadBadge
                          ? `${item.title} (${unreadCount} ${unreadCount === 1 ? "nova" : "novas"})`
                          : item.title
                      }
                      className="rounded-2xl"
                    >
                      <Link
                        to={item.href}
                        onClick={() => {
                          if (hasSubItems) {
                            setOpenMenus((prev) => ({
                              ...prev,
                              [item.href]: true,
                            }));
                          }
                          closeMobileNav();
                        }}
                        className="flex items-center gap-2 w-full"
                      >
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{item.title}</span>
                        {showUnreadBadge ? (
                          <span
                            title={`${unreadCount} ${unreadCount === 1 ? "nova consulta" : "novas consultas"}`}
                            className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white shadow-sm ring-2 ring-red-100 dark:ring-red-950 animate-in fade-in zoom-in"
                          >
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        ) : null}
                      </Link>
                    </SidebarMenuButton>
                    {hasSubItems ? (
                      <>
                        <SidebarMenuAction
                          type="button"
                          aria-label={
                            isSubOpen
                              ? `Recolher submenu de ${item.title}`
                              : `Expandir submenu de ${item.title}`
                          }
                          onClick={() =>
                            setOpenMenus((prev) => ({
                              ...prev,
                              [item.href]: !isSubOpen,
                            }))
                          }
                          className="rounded-lg"
                        >
                          <ChevronRight
                            className={`size-4 transition-transform duration-200 ${
                              isSubOpen ? "rotate-90" : ""
                            }`}
                          />
                        </SidebarMenuAction>
                        {isSubOpen ? (
                          <SidebarMenuSub>
                            {item.subItems!.map((subItem) => {
                              const SubIcon = subItem.icon;
                              const subHasChildren = Boolean(
                                subItem.subItems?.length,
                              );
                              const subActive = isActivePath(
                                location.pathname,
                                subItem.href,
                                subHasChildren,
                              );
                              const isNestedOpen =
                                openMenus[subItem.href] ?? false;
                              return (
                                <SidebarMenuSubItem key={subItem.href}>
                                  <div className="relative flex items-center">
                                    <SidebarMenuSubButton
                                      asChild
                                      isActive={subActive}
                                      className={`rounded-xl flex-1 ${subHasChildren ? "pr-7" : ""}`}
                                    >
                                      <Link
                                        to={subItem.href}
                                        onClick={() => {
                                          if (subHasChildren) {
                                            setOpenMenus((prev) => ({
                                              ...prev,
                                              [subItem.href]: true,
                                            }));
                                          }
                                          closeMobileNav();
                                        }}
                                      >
                                        <SubIcon className="size-4 shrink-0" />
                                        <span>{subItem.title}</span>
                                      </Link>
                                    </SidebarMenuSubButton>
                                    {subHasChildren ? (
                                      <button
                                        type="button"
                                        aria-label={
                                          isNestedOpen
                                            ? `Recolher submenu de ${subItem.title}`
                                            : `Expandir submenu de ${subItem.title}`
                                        }
                                        onClick={() =>
                                          setOpenMenus((prev) => ({
                                            ...prev,
                                            [subItem.href]: !isNestedOpen,
                                          }))
                                        }
                                        className="absolute right-1 flex size-5 items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                                      >
                                        <ChevronRight
                                          className={`size-3.5 transition-transform duration-200 ${
                                            isNestedOpen ? "rotate-90" : ""
                                          }`}
                                        />
                                      </button>
                                    ) : null}
                                  </div>
                                  {subHasChildren && isNestedOpen ? (
                                    <SidebarMenuSub className="mr-0 pr-0">
                                      {subItem.subItems!.map((nestedItem) => {
                                        const NestedIcon = nestedItem.icon;
                                        const nestedActive = isActivePath(
                                          location.pathname,
                                          nestedItem.href,
                                        );
                                        return (
                                          <SidebarMenuSubItem
                                            key={nestedItem.href}
                                          >
                                            <SidebarMenuSubButton
                                              asChild
                                              size="sm"
                                              isActive={nestedActive}
                                              className="rounded-xl"
                                            >
                                              <Link
                                                to={nestedItem.href}
                                                onClick={closeMobileNav}
                                              >
                                                <NestedIcon className="size-3.5 shrink-0" />
                                                <span>{nestedItem.title}</span>
                                              </Link>
                                            </SidebarMenuSubButton>
                                          </SidebarMenuSubItem>
                                        );
                                      })}
                                    </SidebarMenuSub>
                                  ) : null}
                                </SidebarMenuSubItem>
                              );
                            })}
                          </SidebarMenuSub>
                        ) : null}
                      </>
                    ) : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem className="rounded-lg border bg-white/70 p-2 shadow-sm">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {initials(displayName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {subName}
                </p>
              </div>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
