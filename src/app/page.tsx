import {
  ArrowRight,
  BookOpen,
  Castle,
  Cloud,
  Compass,
  Dices,
  FileSpreadsheet,
  Send,
  Shield,
  Smartphone,
  Swords,
  UserPlus,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  HeroParallaxBackdrop,
  ScrollOrnamentDivider,
  ScrollProgressBar,
  ScrollReveal,
} from "@/modules/home/ui/landing-motion";

interface FeatureItem {
  title: string;
  description: string;
  href: string;
  iconSrc: string;
  badge?: string;
}

const FEATURED_PILLARS: (FeatureItem & { highlights: string[] })[] = [
  {
    title: "Construtor de Aventureiros",
    description:
      "Crie personagens do 1º nível seguindo o Livro do Jogador em 4 etapas — ou gere um aventureiro completo em um clique.",
    href: "/construtor-aventureiro",
    iconSrc: "/new-icons/equipment/head/helm-bassinet-kettle-steel.webp",
    badge: "Livro do Jogador",
    highlights: [
      "3d6 padrão ou 4d6 opcional com troca livre de atributos",
      "Todas as 7 raças, 13 classes, primários e regras de PV",
      "Grimório arcano, feitiços inatos de Gnomo e exportação",
    ],
  },
  {
    title: "Fichas Interativas & Inventário",
    description:
      "Gerencie Personagens, NPCs e Monstros com CA/BA/Velocidade dinâmicos, condições, equipamentos e bagagem do grupo.",
    href: "/fichas",
    iconSrc: "/new-icons/sundries/scrolls/scroll-bound-gold-brown.webp",
    badge: "Mesa em tempo real",
    highlights: [
      "Atributos interativos, Condições com efeitos oficiais e Disposição",
      "Equipe armas, armaduras, consumíveis e transfira itens/moedas",
      "Role ataques, dano e jogadas de proteção em um clique",
    ],
  },
  {
    title: "Compendium Completo",
    description:
      "Pesquise instantaneamente itens, feitiços, monstros, habilidades, raças, classes, regras e listas personalizadas.",
    href: "/compendium",
    iconSrc: "/new-icons/sundries/books/book-embossed-jewel-blue-red.webp",
    badge: "Catálogo & Custom",
    highlights: [
      "Busca rápida por nome, tag, categoria e filtro de escudo",
      "Monstros prontos para virar ficha editável de combate",
      "Catálogo global combinável com criações próprias",
    ],
  },
];

const PLAYER_FEATURES: FeatureItem[] = [
  {
    title: "Gerar Personagem",
    description:
      "Fluxo guiado com cálculos automáticos de CA, movimento, BBA, sobrecarga, idiomas, magias e saída em Markdown.",
    href: "/construtor-aventureiro",
    iconSrc: "/new-icons/equipment/head/helm-bassinet-kettle-steel.webp",
  },
  {
    title: "Fichas de Personagens",
    description:
      "Organize grupos com bagagem compartilhada, controle PV/CA/BA/velocidade dinâmicos, condições, disposição, feitiços, habilidades e notas.",
    href: "/fichas",
    iconSrc: "/new-icons/sundries/scrolls/scroll-bound-gold-brown.webp",
  },
  {
    title: "Loja de Itens & Equipamentos",
    description:
      "Monte carrinhos vinculados à ficha do personagem: desconta automaticamente o ouro (PO) e envia tudo ao inventário.",
    href: "/itens",
    iconSrc: "/new-icons/weapons/swords/sword-hooked-engraved.webp",
  },
  {
    title: "Containers & Bagagens",
    description:
      "Bagagem automática para cada grupo, carroças e baús com moedas (160 = 1 EV), capacidade, drag-and-drop e transferência para fichas.",
    href: "/containers",
    iconSrc: "/new-icons/containers/bags/pack-engraved-leather-blue.webp",
  },
  {
    title: "Oficina & Criação de Itens",
    description:
      "Forje melhorias (prata, obra-prima, superior, mitril/adamantina), poções, pergaminhos, itens mágicos e novos feitiços com prazos e testes SIEGE.",
    href: "/oficina",
    iconSrc: "/new-icons/tools/smithing/anvil.webp",
  },
  {
    title: "Contratados, Capangas & Mercenários",
    description:
      "Calcule custos e prazos de adeptos, sábios, conjuradores, capangas e tropas, gere personalidade, teste Moral/Lealdade e crie Fichas NPC.",
    href: "/contratados",
    iconSrc: "/new-icons/environment/people/group.webp",
  },
  {
    title: "Rolador de Dados",
    description:
      "Role fórmulas como 3d6, 1d20+5 ou 4d6kh3 com histórico persistente e botão flutuante acessível de qualquer tela.",
    href: "/rolagens",
    iconSrc: "/new-icons/sundries/gaming/dice-runed-tan.webp",
  },
];

const KEEPER_FEATURES: FeatureItem[] = [
  {
    title: "Escudo do Mestre",
    description:
      "Acesso rápido a regras, listas e referências marcadas para consulta instantânea durante a aventura.",
    href: "/escudo-do-mestre",
    iconSrc: "/new-icons/equipment/shield/heater-embossed-gold.webp",
  },
  {
    title: "Wiki de Campanha",
    description:
      "Organize notas de campanhas e aventuras em Markdown com menções via @, preview ao passar o mouse e backlinks.",
    href: "/wiki",
    iconSrc: "/new-icons/sundries/books/book-open-brown.webp",
  },
  {
    title: "Tempo & Calendário",
    description:
      "Controle horas, turnos de exploração (tochas, lanternas, descanso e monstros errantes) e calendários customizáveis com notas.",
    href: "/tempo",
    iconSrc: "/new-icons/magic/time/clock-spinning-gold-pink.webp",
  },
  {
    title: "Tabelas de Rolagem",
    description:
      "Crie, importe via JSON e role tabelas aleatórias com intervalos, sub-tabelas encadeadas e modo sem reposição.",
    href: "/tabelas",
    iconSrc: "/new-icons/sundries/scrolls/scroll-rolled-tan.webp",
  },
  {
    title: "Mapas de Dungeon",
    description:
      "Estruture masmorras, salas, encontros e anotações de exploração para conduzir suas sessões com clareza.",
    href: "/dungeon",
    iconSrc: "/new-icons/sundries/documents/blueprint-magical-brown.webp",
  },
  {
    title: "Editor Hexcrawl",
    description:
      "Desenhe mapas regionais em hexágonos com terrenos, rios, estradas, zonas, pontos de referência, Fog of War e notas.",
    href: "/editor-hexcrawl",
    iconSrc: "/pontos-referencia/castelo.webp",
  },
  {
    title: "Board (Quadro Interativo)",
    description:
      "Quadro infinito estilo Miro para rascunhos, desenhos livres, post-its, molduras, setas e cards linkados de Fichas, Compendium e Wiki.",
    href: "/board",
    iconSrc: "/new-icons/sundries/documents/blueprint-magical-brown.webp",
  },
  {
    title: "Gerador de Tesouro",
    description:
      "Gere moedas, gemas, objetos de arte e tesouros mágicos — e envie o saque direto para a bagagem do grupo ativo em um clique.",
    href: "/tesouro",
    iconSrc: "/new-icons/containers/chest/chest-reinforced-steel-brown.webp",
  },
  {
    title: "Compendium do Guardião",
    description:
      "Consulte bestiário, magias e equipamentos ou importe registros em lote via JSON para expandir sua campanha.",
    href: "/compendium",
    iconSrc: "/new-icons/sundries/books/book-embossed-jewel-blue-red.webp",
  },
];

const INTEGRATIONS = [
  {
    title: "TaleSpire Symbiote",
    description:
      "Invoque miniaturas vinculadas às fichas e envie rolagens de dados 3D diretamente para o tabuleiro.",
    icon: Dices,
  },
  {
    title: "Obsidian & Discord",
    description:
      "Copie personagens prontos em Markdown para Obsidian ou publique novas criações direto via Webhook do Discord.",
    icon: Send,
  },
  {
    title: "Nuvem, Offline & Backup",
    description:
      "Sincronize fichas, campanhas, mapas e contratados na nuvem via Firebase, use offline e faça backup JSON em um clique.",
    icon: Cloud,
  },
  {
    title: "Mesa & Celular",
    description:
      "Layout adaptado tanto para a tela do Guardião do Castelo quanto para a ficha rápida dos jogadores no celular.",
    icon: Smartphone,
  },
];

function FeatureGridCard({
  item,
  delayMs = 0,
}: {
  item: FeatureItem;
  delayMs?: number;
}) {
  return (
    <ScrollReveal delayMs={delayMs} variant="scale" className="h-full">
      <Link href={item.href} className="group block h-full">
        <Card className="h-full transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/55 hover:shadow-lg hover:shadow-amber-500/5 bg-card/90">
          <CardHeader className="pb-2">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 shrink-0 rounded-lg border border-amber-500/25 bg-amber-500/10 p-1 overflow-hidden transition-transform duration-300 group-hover:scale-105 group-hover:border-amber-500/50">
                <Image
                  src={item.iconSrc}
                  alt={item.title}
                  width={44}
                  height={44}
                  className="h-full w-full rounded object-cover transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    {item.title}
                  </CardTitle>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-60 transition-transform duration-200 group-hover:translate-x-1 group-hover:opacity-100 group-hover:text-amber-600 dark:group-hover:text-amber-400" />
                </div>
                <CardDescription className="text-xs leading-relaxed">
                  {item.description}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>
      </Link>
    </ScrollReveal>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 py-4 sm:py-6 pb-16">
      <ScrollProgressBar />

      {/* Barra superior leve com trigger da sidebar */}
      <div className="flex items-center gap-2">
        <SidebarTrigger variant="outline" size="lg" className="p-4" />
        <span className="text-xs font-medium text-muted-foreground hidden sm:inline">
          Suíte para mesas de Castles & Crusades
        </span>
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-stone-950 p-6 sm:p-10 shadow-lg">
        <HeroParallaxBackdrop
          src="/hero.webp"
          alt="Ilustração de fantasia medieval de Castles & Crusades"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-stone-950/90 via-stone-950/75 to-stone-950/50"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-stone-950/80 via-transparent to-stone-950/35"
        />

        <div className="relative z-10 grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-stone-950/65 backdrop-blur-sm px-3 py-1 text-xs font-medium text-amber-100">
              <Castle className="h-3.5 w-3.5 text-amber-400" />
              <span>Castles & Crusades App (Não-oficial)</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-balance leading-[1.1] text-white drop-shadow-xs">
              Tudo o que sua mesa de{" "}
              <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-300 bg-clip-text text-transparent">
                Castles & Crusades
              </span>{" "}
              precisa em um só lugar.
            </h1>

            <p className="text-sm sm:text-base text-stone-200/90 max-w-2xl leading-relaxed">
              Crie personagens seguindo o Livro do Jogador, gerencie fichas
              interativas, oficina de itens e contratados, consulte o Compendium
              e conduza campanhas com wiki, hexcrawl, turnos, calendários,
              tabelas e mapas de dungeon.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="gap-2 cursor-pointer shadow-md"
              >
                <Link href="/construtor-aventureiro">
                  <UserPlus className="h-4 w-4" />
                  Gerar Personagem
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="gap-2 cursor-pointer border-white/25 bg-stone-950/55 text-white backdrop-blur-sm hover:bg-stone-900/80 hover:text-amber-200 hover:border-amber-400/50 dark:bg-stone-950/55 dark:border-white/25 dark:hover:bg-stone-900/80"
              >
                <Link href="/fichas">
                  <FileSpreadsheet className="h-4 w-4" />
                  Abrir Fichas
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="gap-1.5 cursor-pointer text-stone-100 hover:bg-white/10 hover:text-amber-200 dark:hover:bg-white/10"
              >
                <Link href="/compendium">
                  <BookOpen className="h-4 w-4" />
                  Explorar Compendium
                </Link>
              </Button>
            </div>
          </div>

          {/* Vitrine visual compacta à direita do Hero */}
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/construtor-aventureiro"
              className="group rounded-xl border border-white/15 bg-stone-950/60 backdrop-blur-md p-3.5 text-white hover:border-amber-400/60 hover:bg-stone-950/75 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <Image
                  src="/new-icons/equipment/head/helm-bassinet-kettle-steel.webp"
                  alt="Construtor"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-md border border-white/15 object-cover"
                />
                <div>
                  <p className="text-sm font-bold leading-tight text-white">
                    13 Classes
                  </p>
                  <p className="text-[11px] text-stone-300">7 Raças do PHB</p>
                </div>
              </div>
            </Link>

            <Link
              href="/fichas"
              className="group rounded-xl border border-white/15 bg-stone-950/60 backdrop-blur-md p-3.5 text-white hover:border-amber-400/60 hover:bg-stone-950/75 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <Image
                  src="/new-icons/weapons/swords/sword-hooked-engraved.webp"
                  alt="Combate e Itens"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-md border border-white/15 object-cover"
                />
                <div>
                  <p className="text-sm font-bold leading-tight text-white">
                    Fichas & Loot
                  </p>
                  <p className="text-[11px] text-stone-300">
                    Equipar e transferir
                  </p>
                </div>
              </div>
            </Link>

            <Link
              href="/tempo"
              className="group rounded-xl border border-white/15 bg-stone-950/60 backdrop-blur-md p-3.5 text-white hover:border-amber-400/60 hover:bg-stone-950/75 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <Image
                  src="/new-icons/magic/time/clock-spinning-gold-pink.webp"
                  alt="Tempo e Calendário"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-md border border-white/15 object-cover"
                />
                <div>
                  <p className="text-sm font-bold leading-tight text-white">
                    Exploração
                  </p>
                  <p className="text-[11px] text-stone-300">
                    Turnos & Calendário
                  </p>
                </div>
              </div>
            </Link>

            <Link
              href="/tabelas"
              className="group rounded-xl border border-white/15 bg-stone-950/60 backdrop-blur-md p-3.5 text-white hover:border-amber-400/60 hover:bg-stone-950/75 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <Image
                  src="/new-icons/sundries/gaming/dice-runed-tan.webp"
                  alt="Tabelas e Dados"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-md border border-white/15 object-cover"
                />
                <div>
                  <p className="text-sm font-bold leading-tight text-white">
                    Tabelas & Dados
                  </p>
                  <p className="text-[11px] text-stone-300">
                    Rolagem & TaleSpire
                  </p>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Pilares em Destaque */}
      <section className="space-y-4">
        <ScrollReveal className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Destaques principais
          </h2>
          <p className="text-sm text-muted-foreground">
            Ferramentas integradas entre si para acelerar a preparação e manter
            o foco na aventura.
          </p>
        </ScrollReveal>

        <div className="grid gap-4 md:grid-cols-3">
          {FEATURED_PILLARS.map((pillar, index) => (
            <ScrollReveal
              key={pillar.href}
              delayMs={index * 90}
              variant="scale"
              className="h-full"
            >
              <Link href={pillar.href} className="group block h-full">
                <Card className="h-full flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/55 hover:shadow-lg hover:shadow-amber-500/5">
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-12 w-12 rounded-xl border border-amber-500/30 bg-amber-500/10 p-1 overflow-hidden transition-transform duration-300 group-hover:scale-105">
                        <Image
                          src={pillar.iconSrc}
                          alt={pillar.title}
                          width={48}
                          height={48}
                          className="h-full w-full rounded-lg object-cover transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
                        />
                      </div>
                      {pillar.badge && (
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-medium"
                        >
                          {pillar.badge}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <CardTitle className="text-lg group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors flex items-center justify-between gap-2">
                        <span>{pillar.title}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-amber-600 dark:group-hover:text-amber-400" />
                      </CardTitle>
                      <CardDescription className="text-xs sm:text-sm leading-relaxed">
                        {pillar.description}
                      </CardDescription>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-0">
                    <ul className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                      {pillar.highlights.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </Link>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <ScrollOrnamentDivider />

      {/* Para Jogadores */}
      <section className="space-y-4">
        <ScrollReveal className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Swords className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Para Jogadores</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Da criação do personagem ao controle de carga, compras, oficina e
              contratados.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PLAYER_FEATURES.map((item, index) => (
            <FeatureGridCard
              key={item.title}
              item={item}
              delayMs={(index % 3) * 75}
            />
          ))}
        </div>
      </section>

      <ScrollOrnamentDivider />

      {/* Para o Guardião do Castelo */}
      <section className="space-y-4">
        <ScrollReveal className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              Para o Guardião do Castelo
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Tudo pronto para arbitrar explorações, encontros, calendários e
              recompensas sem perder o ritmo.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KEEPER_FEATURES.map((item, index) => (
            <FeatureGridCard
              key={item.title}
              item={item}
              delayMs={(index % 3) * 75}
            />
          ))}
        </div>
      </section>

      <ScrollOrnamentDivider />

      {/* Diferenciais & Integrações */}
      <section className="space-y-4">
        <ScrollReveal className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              Feito para a sua mesa
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Integrações opcionais e armazenamento prático para jogar online ou
              presencialmente.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INTEGRATIONS.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal
                key={item.title}
                delayMs={index * 70}
                variant="scale"
                className="h-full"
              >
                <Card className="h-full bg-muted/30 transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/40 hover:shadow-md">
                  <CardHeader className="space-y-2 pb-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border bg-background text-amber-600 dark:text-amber-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <CardTitle className="text-sm">{item.title}</CardTitle>
                    <CardDescription className="text-xs leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* CTA Final + Rodapé */}
      <ScrollReveal variant="scale">
        <section className="rounded-2xl border bg-muted/40 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              Pronto para a próxima aventura?
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Comece gerando um novo aventureiro ou configure suas preferências
              e backups em Configurações.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button asChild className="gap-1.5 cursor-pointer">
              <Link href="/construtor-aventureiro">
                <UserPlus className="h-4 w-4" />
                Gerar Personagem
              </Link>
            </Button>
            <Button asChild variant="outline" className="cursor-pointer">
              <Link href="/configuracoes">Configurações</Link>
            </Button>
          </div>
        </section>
      </ScrollReveal>

      <footer className="border-t pt-6 text-center text-xs text-muted-foreground space-y-1">
        <p className="font-medium text-foreground/80">
          Castles & Crusades App — Projeto independente e não-oficial feito de
          fãs para fãs.
        </p>
        <p>
          Castles & Crusades® e SIEGE Engine™ são marcas registradas da Troll
          Lord Games. Versão brasileira publicada pela Editora Aithos.
        </p>
      </footer>
    </div>
  );
}
