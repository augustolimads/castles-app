import {
  Backpack,
  BookMarked,
  BookOpen,
  BookSearch,
  Clock,
  Coins,
  Compass,
  Dices,
  FileSpreadsheet,
  Hammer,
  HandCoinsIcon,
  Home,
  LayoutDashboard,
  type LucideIcon,
  Map as MapIcon,
  Shield,
  ShoppingBasket,
  Table2,
  User2Icon,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";

export interface SidebarNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  isBlocked: boolean;
}

export interface SidebarNavGroup {
  id: string;
  title: string;
  icon: LucideIcon;
  items: SidebarNavItem[];
}

export const pinnedTopItems: SidebarNavItem[] = [
  {
    title: "Início",
    url: "/",
    icon: Home,
    isBlocked: false,
  },
];

export const navGroups: SidebarNavGroup[] = [
  {
    id: "personagens",
    title: "Personagens",
    icon: Users,
    items: [
      {
        title: "Fichas",
        url: "/fichas",
        icon: FileSpreadsheet,
        isBlocked: false,
      },
      {
        title: "Gerar Personagem",
        url: "/construtor-aventureiro",
        icon: User2Icon,
        isBlocked: false,
      },
      {
        title: "Containers & Bagagens",
        url: "/containers",
        icon: Backpack,
        isBlocked: false,
      },
      {
        title: "Contratados",
        url: "/contratados",
        icon: UserCheck,
        isBlocked: false,
      },
    ],
  },
  {
    id: "itens-economia",
    title: "Itens & Economia",
    icon: Coins,
    items: [
      {
        title: "Itens & Equipamentos",
        url: "/itens",
        icon: ShoppingBasket,
        isBlocked: false,
      },
      {
        title: "Oficina",
        url: "/oficina",
        icon: Hammer,
        isBlocked: false,
      },
      {
        title: "Gerador de Tesouro",
        url: "/tesouro",
        icon: HandCoinsIcon,
        isBlocked: false,
      },
    ],
  },
  {
    id: "campanha-mapas",
    title: "Campanha & Mapas",
    icon: Compass,
    items: [
      {
        title: "Wiki",
        url: "/wiki",
        icon: BookMarked,
        isBlocked: false,
      },
      {
        title: "Mapas (Dungeon)",
        url: "/dungeon",
        icon: MapIcon,
        isBlocked: false,
      },
      {
        title: "Editor Hexcrawl",
        url: "/editor-hexcrawl",
        icon: Compass,
        isBlocked: false,
      },
      {
        title: "Board (Quadro)",
        url: "/board",
        icon: LayoutDashboard,
        isBlocked: false,
      },
      {
        title: "Tempo",
        url: "/tempo",
        icon: Clock,
        isBlocked: false,
      },
    ],
  },
  {
    id: "regras-mesa",
    title: "Regras & Mesa",
    icon: BookOpen,
    items: [
      {
        title: "Compendium",
        url: "/compendium",
        icon: BookSearch,
        isBlocked: false,
      },
      {
        title: "Escudo do Mestre",
        url: "/escudo-do-mestre",
        icon: Shield,
        isBlocked: false,
      },
      {
        title: "Rolagens",
        url: "/rolagens",
        icon: Dices,
        isBlocked: false,
      },
      {
        title: "Tabelas",
        url: "/tabelas",
        icon: Table2,
        isBlocked: false,
      },
    ],
  },
];

export const pinnedBottomItems: SidebarNavItem[] = [
  {
    title: "Configurações",
    url: "/configuracoes",
    icon: UserCog,
    isBlocked: false,
  },
];

export const DEFAULT_OPEN_SIDEBAR_GROUPS = ["personagens"];

export const items: SidebarNavItem[] = [
  ...pinnedTopItems,
  ...navGroups.flatMap((group) => group.items),
  ...pinnedBottomItems,
];
