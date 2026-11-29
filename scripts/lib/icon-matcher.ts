import { readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";

export const TARGET_ICON_CATEGORIES = new Set([
  "itens",
  "feitiços",
  "habilidades",
  "monstros",
  "raças",
  "classes",
]);

export interface MatchableEntity {
  id?: string;
  category: string;
  name: string;
  shortDescription?: string;
  completeDescription?: string;
  type?: string;
  tags?: string[];
  biome?: string;
  effect?: string;
  primaryAttribute?: string;
}

interface IndexedIcon {
  relPath: string; // "/new-icons/weapons/daggers/dagger-black.webp"
  topDir: string;
  subDir: string; // "weapons/daggers"
  baseName: string;
  tokens: Set<string>;
  tokenList: string[];
  isElementalOrGlowing: boolean;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scanIcons(rootDir: string): IndexedIcon[] {
  const results: IndexedIcon[] = [];

  function walk(currentDir: string) {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".webp")) {
        const relFromNewIcons = fullPath
          .slice(rootDir.length)
          .replace(/\\/g, "/")
          .replace(/^\/+/, "");
        const parts = relFromNewIcons.split("/");
        const topDir = parts[0] ?? "";
        const subDir = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : topDir;
        const baseName = basename(entry.name, ".webp").toLowerCase();
        const tokenList = baseName.split(/[-_\s]+/).filter(Boolean);
        const tokens = new Set(tokenList);
        const isElementalOrGlowing =
          tokens.has("glowing") ||
          tokens.has("lava") ||
          tokens.has("lightning") ||
          tokens.has("pink") ||
          tokens.has("magenta") ||
          tokens.has("teal") ||
          tokens.has("elemental") ||
          tokens.has("rune") ||
          tokens.has("magic");

        results.push({
          relPath: `/new-icons/${relFromNewIcons}`,
          topDir,
          subDir,
          baseName,
          tokens,
          tokenList,
          isElementalOrGlowing,
        });
      }
    }
  }

  walk(rootDir);
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

// Camada 1: Overrides exatos curados (nome normalizado -> caminho relativo em /new-icons/)
// Inclui os exemplos fornecidos pelo usuário e itens/entidades emblemáticas.
const EXACT_NAME_OVERRIDES: Record<string, string> = {
  // Exemplos explícitos do usuário
  adaga: "/new-icons/weapons/daggers/dagger-black.webp",
  alabarda: "/new-icons/weapons/polearms/halberd-crescent-small-spiked.webp",
  cajado: "/new-icons/weapons/staves/staff-simple.webp",
  "cajado 3m": "/new-icons/weapons/staves/staff-simple-brown.webp",
};

interface RuleSpec {
  pattern: RegExp;
  subDirs: string[];
  keywords: string[];
  secondary?: string[];
  preferMundane?: boolean;
}

// Regras PT -> EN para ITENS (verificadas em ordem de especificidade)
const ITEM_RULES: RuleSpec[] = [
  // Armas específicas
  {
    pattern: /\badaga\b|\bpunhal\b|\bponiard\b|\bmain gauche\b|\bkatar\b/,
    subDirs: ["weapons/daggers"],
    keywords: ["dagger"],
    secondary: ["black", "steel", "simple", "curved"],
    preferMundane: true,
  },
  {
    pattern: /\bfaca\b|\bnavalha\b/,
    subDirs: ["weapons/daggers", "tools/cooking"],
    keywords: ["knife", "dagger"],
    secondary: ["simple", "steel", "blade"],
    preferMundane: true,
  },
  {
    pattern: /\balabarda\b/,
    subDirs: ["weapons/polearms"],
    keywords: ["halberd"],
    secondary: ["steel", "crescent", "spiked"],
    preferMundane: true,
  },
  {
    pattern: /\bglaive\b|\bguisarme\b|\bfauchard\b|\bsodegarami\b/,
    subDirs: ["weapons/polearms"],
    keywords: ["glaive", "halberd"],
    secondary: ["steel", "simple", "hooked"],
    preferMundane: true,
  },
  {
    pattern: /\btridente\b|\bforcado\b|\bgarfo\b|\branseur\b/,
    subDirs: ["weapons/polearms"],
    keywords: ["trident", "spear", "pike"],
    secondary: ["steel", "pronged"],
    preferMundane: true,
  },
  {
    pattern: /\blanca\b|\bpique\b|\bpartisan\b|\bazagaia\b|\barpao\b/,
    subDirs: ["weapons/polearms", "weapons/thrown"],
    keywords: ["spear", "pike", "lance", "javelin"],
    secondary: ["steel", "simple", "wood"],
    preferMundane: true,
  },
  {
    pattern: /\bcimitarra\b|\bfalcione\b|\bsabre\b|\bmachete\b|\bcutelo\b/,
    subDirs: ["weapons/swords"],
    keywords: ["scimitar", "falchion", "sabre", "curved", "sword"],
    secondary: ["steel", "simple", "grey"],
    preferMundane: true,
  },
  {
    pattern: /\brapieira\b/,
    subDirs: ["weapons/swords"],
    keywords: ["rapier", "sword"],
    secondary: ["thin", "steel", "guard"],
    preferMundane: true,
  },
  {
    pattern: /\bespada de duas maos\b|\bespada bastarda\b|\bflamberg\b/,
    subDirs: ["weapons/swords"],
    keywords: ["greatsword", "sword"],
    secondary: ["steel", "crossguard", "grey"],
    preferMundane: true,
  },
  {
    pattern: /\bespada curta\b/,
    subDirs: ["weapons/swords"],
    keywords: ["shortsword", "sword"],
    secondary: ["simple", "steel", "short"],
    preferMundane: true,
  },
  {
    pattern: /\bespada\b/,
    subDirs: ["weapons/swords"],
    keywords: ["sword", "broad", "longsword"],
    secondary: ["steel", "simple", "grey"],
    preferMundane: true,
  },
  {
    pattern: /\bmachado\b|\bbardiche\b/,
    subDirs: ["weapons/axes", "weapons/thrown"],
    keywords: ["axe", "battle", "hatchet"],
    secondary: ["steel", "wood", "simple"],
    preferMundane: true,
  },
  {
    pattern: /\bfoice\b|\bpodao\b/,
    subDirs: ["weapons/sickles", "weapons/polearms"],
    keywords: ["sickle", "scythe"],
    secondary: ["steel", "curved"],
    preferMundane: true,
  },
  {
    pattern: /\bmangual\b|\bgato de nove\b|\bchicote\b/,
    subDirs: ["weapons/maces", "weapons/misc"],
    keywords: ["flail", "whip"],
    secondary: ["spiked", "steel", "grey"],
    preferMundane: true,
  },
  {
    pattern: /\bmaca\b|\bmorningstar\b|\bgodentag\b/,
    subDirs: ["weapons/maces"],
    keywords: ["mace", "morningstar", "flail"],
    secondary: ["spiked", "steel", "iron"],
    preferMundane: true,
  },
  {
    pattern: /\bmartelo\b|\bmalho\b|\bmarreta\b/,
    subDirs: ["weapons/hammers", "tools/smithing"],
    keywords: ["hammer", "warhammer", "maul"],
    secondary: ["steel", "iron", "wood"],
    preferMundane: true,
  },
  {
    pattern: /\bpicareta\b/,
    subDirs: ["tools/hand", "weapons/hammers", "weapons/polearms"],
    keywords: ["pick", "pickaxe", "hammer"],
    secondary: ["iron", "steel", "wood"],
    preferMundane: true,
  },
  {
    pattern: /\bclava\b|\bporrete\b/,
    subDirs: ["weapons/clubs"],
    keywords: ["club"],
    secondary: ["wood", "brown", "simple"],
    preferMundane: true,
  },
  {
    pattern: /\bcajado\b/,
    subDirs: ["weapons/staves"],
    keywords: ["staff"],
    secondary: ["simple", "wood", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bcestus\b|\bmanopla\b|\bpunho\b|\bpunhos\b/,
    subDirs: ["weapons/fist", "equipment/hand"],
    keywords: ["gauntlet", "knuckles", "claw", "fist", "glove"],
    secondary: ["brass", "steel", "iron"],
    preferMundane: true,
  },
  {
    pattern: /\bbesta\b/,
    subDirs: ["weapons/crossbows"],
    keywords: ["crossbow"],
    secondary: ["wood", "heavy", "black", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\barco longo\b/,
    subDirs: ["weapons/bows"],
    keywords: ["longbow", "bow"],
    secondary: ["wood", "brown", "simple"],
    preferMundane: true,
  },
  {
    pattern: /\barco\b/,
    subDirs: ["weapons/bows"],
    keywords: ["bow", "shortbow", "recurve"],
    secondary: ["wood", "brown", "black"],
    preferMundane: true,
  },
  {
    pattern: /\bfunda\b|\bpedra\b/,
    subDirs: ["weapons/slings", "commodities/stone"],
    keywords: ["sling", "slingshot", "stone", "rock"],
    preferMundane: true,
  },
  {
    pattern: /\bflecha\b|\bvirote\b|\bdardo\b|\bzarabatana\b/,
    subDirs: ["weapons/ammunition", "weapons/thrown"],
    keywords: ["arrow", "bolt", "dart"],
    secondary: ["broadhead", "wood", "steel"],
    preferMundane: true,
  },
  {
    pattern: /\bbolas\b|\bboleadeira\b|\baclis\b|\bpegador\b/,
    subDirs: ["weapons/thrown", "weapons/misc"],
    keywords: ["net", "bolas", "whip", "thrown", "rope"],
    preferMundane: true,
  },
  {
    pattern: /\baljava\b/,
    subDirs: ["containers/ammunition"],
    keywords: ["quiver", "arrows", "bolts"],
    preferMundane: true,
  },
  // Escudos e Elmos e Armaduras
  {
    pattern: /\bbroquel\b/,
    subDirs: ["equipment/shield"],
    keywords: ["buckler"],
    secondary: ["wood", "iron", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bescudo\b|\bpavis\b/,
    subDirs: ["equipment/shield"],
    keywords: ["shield", "kite", "heater", "tower", "buckler"],
    secondary: ["wood", "steel", "iron"],
    preferMundane: true,
  },
  {
    pattern:
      /\belmo\b|\barmete\b|\bbarbuta\b|\bcasquete\b|\bcoifa\b|\bchapeu de guerra\b|\bbenin\b/,
    subDirs: ["equipment/head"],
    keywords: ["helm", "helmet", "hood", "cap", "coif"],
    secondary: ["steel", "iron", "leather"],
    preferMundane: true,
  },
  {
    pattern:
      /\bcota de malha\b|\bloriga\b|\bcota de aneis\b|\bcota de escamas\b/,
    subDirs: ["equipment/chest"],
    keywords: ["chain", "mail", "scale", "breastplate"],
    secondary: ["steel", "grey", "iron"],
    preferMundane: true,
  },
  {
    pattern:
      /\barmadura completa\b|\barmadura de placas\b|\bcota de placas\b|\bpeitoral\b|\bconjunto\b|\bhussarda\b/,
    subDirs: ["equipment/chest"],
    keywords: ["breastplate", "plate", "cuirass", "armor"],
    secondary: ["steel", "bronze", "grey"],
    preferMundane: true,
  },
  {
    pattern:
      /\bcouro\b|\bbrigandina\b|\barmadura acolchoada\b|\bpeles\b|\bcota de talas\b|\bcota de bandas\b|\bcasaco de couro\b/,
    subDirs: ["equipment/chest"],
    keywords: ["leather", "vest", "tunic", "banded", "padded", "fur"],
    secondary: ["brown", "simple"],
    preferMundane: true,
  },
  // Roupas e acessórios
  {
    pattern: /\banel\b/,
    subDirs: ["equipment/finger"],
    keywords: ["ring", "band"],
    secondary: ["gold", "silver", "signet"],
    preferMundane: true,
  },
  {
    pattern: /\bbijuteria\b|\brosario\b|\bsimbolo sagrado\b/,
    subDirs: ["equipment/neck", "commodities/treasure"],
    keywords: ["amulet", "necklace", "pendant", "holy", "cross", "medallion"],
    preferMundane: true,
  },
  {
    pattern: /\bbotas\b|\bsapatos\b|\bmeias\b/,
    subDirs: ["equipment/feet"],
    keywords: ["boots", "shoes", "slippers"],
    secondary: ["leather", "brown", "simple"],
    preferMundane: true,
  },
  {
    pattern: /\bluvas\b/,
    subDirs: ["equipment/hand"],
    keywords: ["gloves", "glove", "gauntlet"],
    secondary: ["leather", "cloth", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bcapa\b|\bmanto\b|\bcachecol\b/,
    subDirs: ["equipment/back", "equipment/shoulder"],
    keywords: ["cloak", "cape", "mantle", "scarf"],
    secondary: ["simple", "brown", "blue"],
    preferMundane: true,
  },
  {
    pattern: /\bcapuz\b|\bbone\b|\bchapeu\b/,
    subDirs: ["equipment/head"],
    keywords: ["hood", "hat", "cap"],
    secondary: ["leather", "cloth", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bcinto\b|\bcinturao\b|\bbaldrico\b/,
    subDirs: ["equipment/waist"],
    keywords: ["belt", "sash", "girdle"],
    secondary: ["leather", "brown", "buckle"],
    preferMundane: true,
  },
  {
    pattern: /\bcalca\b|\bcalcas\b|\bsaia\b/,
    subDirs: ["equipment/leg"],
    keywords: ["pants", "trousers", "leggings", "skirt"],
    secondary: ["cloth", "brown", "simple"],
    preferMundane: true,
  },
  {
    pattern:
      /\btunica\b|\bvestido\b|\bbatina\b|\bcolete\b|\bgibao\b|\bjaleco\b|\bkaftan\b|\broupas\b/,
    subDirs: ["equipment/chest"],
    keywords: ["tunic", "shirt", "robe", "vest", "doublet", "coat"],
    secondary: ["cloth", "brown", "simple"],
    preferMundane: true,
  },
  // Iluminação e sobrevivência
  {
    pattern: /\btocha\b/,
    subDirs: ["sundries/lights"],
    keywords: ["torch"],
    secondary: ["wood", "lit", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\blanterna\b|\blampada\b|\bfarol\b/,
    subDirs: ["sundries/lights"],
    keywords: ["lantern", "lamp"],
    secondary: ["brass", "iron", "oil"],
    preferMundane: true,
  },
  {
    pattern: /\bvela\b/,
    subDirs: ["sundries/lights"],
    keywords: ["candle"],
    secondary: ["wax", "white", "lit"],
    preferMundane: true,
  },
  {
    pattern: /\bestacas\b|\bpregos\b/,
    subDirs: ["tools/fasteners", "tools/hand"],
    keywords: ["nail", "nails", "spike", "piton", "stake", "pin"],
    preferMundane: true,
  },
  {
    pattern: /\bcorda\b|\bcordao\b|\bgancho de escalada\b|\bgancho\b/,
    subDirs: ["sundries/survival", "tools/fasteners"],
    keywords: ["rope", "hook", "grappling", "cord"],
    secondary: ["coiled", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bcorrente\b|\balgemas\b/,
    subDirs: ["tools/fasteners", "sundries/survival"],
    keywords: ["chain", "shackles", "manacles", "link"],
    preferMundane: true,
  },
  {
    pattern: /\bcadeado\b|\bchaveiro\b/,
    subDirs: ["sundries/misc", "tools/hand"],
    keywords: ["lock", "padlock", "key", "lockpick"],
    preferMundane: true,
  },
  {
    pattern: /\btenda\b|\bsaco de dormir\b|\bcobertor\b|\brede de dormir\b/,
    subDirs: ["sundries/survival", "environment/settlement"],
    keywords: ["tent", "bedroll", "blanket", "camp"],
    preferMundane: true,
  },
  {
    pattern: /\barmadilha\b/,
    subDirs: ["environment/traps"],
    keywords: ["trap", "bear", "snare", "iron"],
    preferMundane: true,
  },
  {
    pattern: /\bpederneira\b|\bcaixa de fogo\b|\blenha\b/,
    subDirs: ["sundries/survival", "commodities/wood", "sundries/lights"],
    keywords: ["tinderbox", "flint", "fire", "firewood", "wood", "match"],
    preferMundane: true,
  },
  {
    pattern: /\bmochila\b|\bbolsa\b|\bsaco\b|\balforjes\b|\bcesto\b/,
    subDirs: ["containers/bags"],
    keywords: ["pack", "backpack", "pouch", "sack", "bag", "basket"],
    secondary: ["leather", "brown", "simple"],
    preferMundane: true,
  },
  {
    pattern: /\bbau\b|\bcaixao\b/,
    subDirs: ["containers/chest", "containers/boxes"],
    keywords: ["chest", "box", "crate", "coffin"],
    secondary: ["wood", "iron", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bbarril\b|\bbalde\b/,
    subDirs: ["containers/barrels", "containers/misc"],
    keywords: ["barrel", "keg", "bucket"],
    secondary: ["wood", "brown"],
    preferMundane: true,
  },
  {
    pattern: /\bbandagens\b/,
    subDirs: ["commodities/cloth", "skills/wounds"],
    keywords: ["cloth", "wrap", "linen", "bandage", "white"],
    preferMundane: true,
  },
  {
    pattern: /\bagua benta\b|\boleo\b|\bfrasco\b|\bpote\b/,
    subDirs: ["consumables/potions", "containers/kitchenware"],
    keywords: ["vial", "flask", "bottle", "jar", "potion"],
    preferMundane: true,
  },
  {
    pattern: /\bgarrafa\b|\bcantil\b|\bcabaca\b|\bcaneca\b/,
    subDirs: [
      "consumables/drinks",
      "containers/kitchenware",
      "sundries/survival",
    ],
    keywords: [
      "waterskin",
      "pitcher",
      "jug",
      "bottle",
      "mug",
      "tankard",
      "tea",
    ],
    preferMundane: true,
  },
  // Instrumentos musicais
  {
    pattern:
      /\bbandolim\b|\bharpa\b|\bcitara\b|\bflauta\b|\bgaita\b|\bcorneta\b|\btambor\b|\bgongo\b|\bapito\b/,
    subDirs: ["tools/instruments"],
    keywords: [
      "lute",
      "harp",
      "flute",
      "horn",
      "drum",
      "bell",
      "pipes",
      "instrument",
    ],
    preferMundane: true,
  },
  // Escrita, papel, livros
  {
    pattern: /\bpapel\b|\bpergaminho\b|\bvelino\b|\bestojo para mapas\b/,
    subDirs: ["sundries/scrolls", "sundries/documents"],
    keywords: ["scroll", "parchment", "paper", "map", "letter"],
    preferMundane: true,
  },
  {
    pattern: /\bpena\b|\btinta\b|\bcera de lacrar\b|\bgiz\b/,
    subDirs: ["tools/scribal"],
    keywords: ["quill", "ink", "wax", "seal", "chalk", "pen"],
    preferMundane: true,
  },
  // Ferramentas e cozinha
  {
    pattern: /\bpanela\b|\bchaleira\b|\bpilao\b/,
    subDirs: ["tools/cooking", "containers/kitchenware", "tools/laboratory"],
    keywords: ["pot", "cauldron", "kettle", "mortar", "pestle"],
    preferMundane: true,
  },
  {
    pattern:
      /\bpa\b|\bcavadeira\b|\bpe de cabra\b|\bserra\b|\blima\b|\bformao\b|\btenazes\b|\bpregos\b|\bcunha\b|\bestacas\b|\bpuncao\b|\bpedra de esmeril\b|\bvassoura\b/,
    subDirs: ["tools/hand", "tools/smithing", "tools/fasteners"],
    keywords: [
      "shovel",
      "crowbar",
      "saw",
      "chisel",
      "tongs",
      "nails",
      "spike",
      "piton",
      "hammer",
      "wrench",
    ],
    preferMundane: true,
  },
  {
    pattern: /\bpesca\b/,
    subDirs: ["tools/fishing"],
    keywords: ["fishing", "hook", "rod", "net"],
    preferMundane: true,
  },
  {
    pattern:
      /\bcostura\b|\bsabao\b|\bespelho\b|\bbandagens\b|\bcachimbo\b|\bincenso\b|\bmagnetita\b|\bbolinhas\b/,
    subDirs: ["sundries/misc", "tools/laboratory", "commodities/materials"],
    keywords: [
      "needle",
      "thread",
      "mirror",
      "bandage",
      "pipe",
      "incense",
      "soap",
      "magnet",
      "marbles",
    ],
    preferMundane: true,
  },
  // Provisões e bebidas
  {
    pattern: /\bcerveja\b|\bhidromel\b/,
    subDirs: ["consumables/drinks"],
    keywords: ["ale", "beer", "mug", "tankard", "mead"],
    preferMundane: true,
  },
  {
    pattern: /\bvinho\b|\blicor\b/,
    subDirs: ["consumables/drinks"],
    keywords: ["wine", "bottle", "goblet", "liquor"],
    preferMundane: true,
  },
  {
    pattern: /\bqueijo\b/,
    subDirs: ["consumables/food"],
    keywords: ["cheese"],
    preferMundane: true,
  },
  {
    pattern: /\bcha\b|\btabaco\b|\bgraos\b/,
    subDirs: ["consumables/plants", "consumables/grains"],
    keywords: ["leaf", "herb", "grain", "wheat", "tea"],
    preferMundane: true,
  },
  {
    pattern: /\brefeicao\b|\bracoes\b|\bracao\b/,
    subDirs: ["consumables/food", "consumables/meat"],
    keywords: ["rations", "bread", "steak", "meat", "meal", "soup", "stew"],
    preferMundane: true,
  },
  // Transporte e animais
  {
    pattern: /\bbarco\b|\bbote\b|\bcanoa\b|\bjangada\b/,
    subDirs: ["tools/nautical", "environment/settlement"],
    keywords: ["ship", "boat", "raft", "oar", "anchor", "sail"],
    preferMundane: true,
  },
  {
    pattern: /\bcarroca\b|\bcarruagem\b|\bcarrocao\b|\bbiga\b|\btreno\b/,
    subDirs: ["environment/settlement", "tools/nautical"],
    keywords: ["wagon", "cart", "carriage", "wheel", "chariot"],
    preferMundane: true,
  },
  {
    pattern:
      /\bcavalo\b|\bponei\b|\bmula\b|\bburro\b|\bboi\b|\bcamelo\b|\bjavali\b|\bcanil\b|\bestabulo\b|\bcurral\b|\bmorsa\b/,
    subDirs: ["creatures/mammals", "environment/settlement"],
    keywords: [
      "horse",
      "pony",
      "bull",
      "boar",
      "hound",
      "dog",
      "bear",
      "elk",
      "stable",
    ],
    preferMundane: true,
  },
  {
    pattern:
      /\bsela\b|\barreio\b|\bfreio\b|\bmanta de sela\b|\bcota de montaria\b/,
    subDirs: ["equipment/chest", "creatures/mammals", "commodities/leather"],
    keywords: ["saddle", "barding", "horse", "leather", "harness"],
    preferMundane: true,
  },
  // Alojamento
  {
    pattern: /\bestalagem\b|\bcama\b|\bsuite\b|\bsala comunal\b|\bcomum piso\b/,
    subDirs: ["environment/settlement"],
    keywords: ["house", "inn", "tavern", "village", "castle", "tower", "city"],
    preferMundane: true,
  },
];

// Fallback de subpastas por item.type
const ITEM_TYPE_FALLBACK_SUBDIRS: Record<string, string[]> = {
  arma: ["weapons/swords", "weapons/axes", "weapons/polearms", "weapons/maces"],
  distancia: ["weapons/bows", "weapons/crossbows", "weapons/thrown"],
  municao: ["weapons/ammunition", "containers/ammunition"],
  armadura: ["equipment/chest"],
  elmo: ["equipment/head"],
  escudo: ["equipment/shield"],
  roupas: [
    "equipment/chest",
    "equipment/back",
    "equipment/feet",
    "equipment/head",
  ],
  provisoes: ["consumables/food", "consumables/drinks", "consumables/meat"],
  equipamento: [
    "sundries/survival",
    "tools/hand",
    "containers/bags",
    "sundries/misc",
  ],
  transporte: ["tools/nautical", "creatures/mammals", "environment/settlement"],
  alojamento: ["environment/settlement", "sundries/misc"],
  estabulo: ["creatures/mammals", "environment/settlement"],
};

// Regras PT -> EN para FEITIÇOS
const SPELL_RULES: RuleSpec[] = [
  {
    pattern:
      /\bchama|\bfogo|\bardente|\bcalor|\bincend|\bexplos|\bbola de fogo/,
    subDirs: ["magic/fire"],
    keywords: ["flame", "fire", "ember", "blast", "orb", "barrier"],
  },
  {
    pattern: /\bagua|\bgelo|\bfrio|\bnevoa|\bchuva/,
    subDirs: ["magic/water"],
    keywords: ["water", "wave", "ice", "frost", "droplet", "mist", "bubble"],
  },
  {
    pattern: /\bchoque|\brelampago|\braio|\beletr/,
    subDirs: ["magic/lightning"],
    keywords: ["lightning", "bolt", "spark", "shock", "bolt"],
  },
  {
    pattern:
      /\btempestade sonora|\bsom\b|\bventriloqu|\bmensagem|\bgrito|\bvoz/,
    subDirs: ["magic/sonic"],
    keywords: ["sound", "wave", "scream", "bell", "shout", "sonic"],
  },
  {
    pattern:
      /\bcurar|\bcura\b|\bprimeiros socorros|\bpurificar|\bvida|\bregener/,
    subDirs: ["magic/life", "magic/holy"],
    keywords: ["heart", "heal", "cross", "life", "glow", "hand"],
  },
  {
    pattern:
      /\babençoar|\babencoar|\bsantuario|\bdivino|\bremover medo|\bprotecao contra|\brevelar mortos|\bexpulsar/,
    subDirs: ["magic/holy", "magic/defensive"],
    keywords: [
      "angel",
      "wings",
      "halo",
      "barrier",
      "shield",
      "radiant",
      "light",
    ],
  },
  {
    pattern: /\barmadura|\bescudo\b|\bprotecao|\bresistir|\bforca temporaria/,
    subDirs: ["magic/defensive"],
    keywords: ["shield", "armor", "barrier", "ward", "aegis"],
  },
  {
    pattern: /\bveneno|\bacido|\btoxi/,
    subDirs: ["magic/acid", "skills/toxins"],
    keywords: ["acid", "poison", "vial", "bubble", "green", "skull"],
  },
  {
    pattern:
      /\bmorto|\bmortos-vivos|\bacoite sombrio|\btrevas|\bsombri|\bmorte|\bnecrom/,
    subDirs: ["magic/unholy", "magic/death"],
    keywords: ["skull", "shadow", "dark", "silhouette", "undead", "purple"],
  },
  {
    pattern: /\bluz\b|\baura|\bcores|\borbes dancantes|\bbrilho|\bglamour/,
    subDirs: ["magic/light"],
    keywords: ["orb", "light", "beam", "explosion", "star", "sparkle", "glow"],
  },
  {
    pattern:
      /\binvisib|\bilusao|\bilusori|\bnublar|\bver o invisivel|\bdetectar|\bdiscernir|\bdescobrir|\bidentificar|\balarme|\bolho|\bcompreensao|\bdecifrar/,
    subDirs: ["magic/perception"],
    keywords: ["eye", "vision", "orb", "shadow", "reveal", "hand"],
  },
  {
    pattern:
      /\bsono|\bhipnot|\bencantar|\bcomando|\binfluenciar|\batordoar|\btravar|\babrir/,
    subDirs: ["magic/control"],
    keywords: ["hypnosis", "mind", "chains", "fear", "sleep", "spiral", "hand"],
  },
  {
    pattern:
      /\bsalto|\bpasso|\bvoar|\bleve como|\bdisco flutuante|\bconhecer o caminho|\balcance/,
    subDirs: ["magic/movement", "magic/air"],
    keywords: ["feather", "wing", "boots", "jump", "wind", "arrow", "trail"],
  },
  {
    pattern:
      /\banima|\bfamiliar|\bvegetacao|\bfruto|\bplanta|\btrilha selvagem|\bfada|\bfeerico/,
    subDirs: ["magic/nature"],
    keywords: [
      "leaf",
      "vine",
      "root",
      "plant",
      "paw",
      "tree",
      "thorn",
      "berry",
    ],
  },
  {
    pattern: /\bdragao/,
    subDirs: ["creatures/reptiles", "magic/fire", "magic/defensive"],
    keywords: ["dragon", "scale", "flame"],
  },
  {
    pattern: /\bmiss|\bmissil|\bmisseis|\bfunda magica|\bbordao magico/,
    subDirs: ["magic/light", "magic/fire", "magic/symbols"],
    keywords: ["missile", "bolt", "dart", "projectile", "beam", "staff"],
  },
  {
    pattern:
      /\bruna|\bmarca|\bconsertar|\bapagar|\bprestidigitacao|\balterar|\bservo/,
    subDirs: ["magic/symbols", "magic/time", "magic/control"],
    keywords: ["rune", "glyph", "symbol", "circle", "star", "hand"],
  },
];

// Regras PT -> EN para MONSTROS
const MONSTER_RULES: RuleSpec[] = [
  {
    pattern: /\bdragao lich\b/,
    subDirs: ["creatures/unholy", "creatures/reptiles"],
    keywords: ["skull", "undead", "dragon", "skeleton"],
  },
  {
    pattern:
      /\bdragao\b|\bdragonete\b|^o azul$|^o branco$|^o de bronze$|^o de cobre$|^o de platina$|^o negro$|^ao vermelho$/,
    subDirs: ["creatures/reptiles"],
    keywords: ["dragon"],
    secondary: ["horned", "winged"],
  },
  {
    pattern: /\baran|\baranha\b/,
    subDirs: ["creatures/invertebrates", "creatures/webs"],
    keywords: ["spider", "web"],
  },
  {
    pattern: /\bbesouro\b|\bcentopeia\b|\bdermaptero\b/,
    subDirs: ["creatures/invertebrates"],
    keywords: ["beetle", "bug", "grub", "insect", "centipede", "ant"],
  },
  {
    pattern: /\baguia\b|\bavia\b|\bcocatriz\b|\bbico de machado\b/,
    subDirs: ["creatures/birds"],
    keywords: ["raptor", "hawk", "eagle", "bird", "wings"],
  },
  {
    pattern: /\bcorvideo\b/,
    subDirs: ["creatures/birds"],
    keywords: ["corvid", "raven", "crow", "bird"],
  },
  {
    pattern:
      /\bbasilisco\b|\bcouatl\b|\banquilossauro\b|\bdeinonic|\bestegossauro\b|\bmosassauro\b|\bplesiossauro\b|\bpterossauro\b|\bpteranodonte\b|\btiranossauro\b|\btriceratops\b/,
    subDirs: ["creatures/reptiles"],
    keywords: ["lizard", "iguana", "serpent", "snake", "turtle"],
  },
  {
    pattern: /\barvore\b|\bdriade\b/,
    subDirs: ["magic/nature", "environment/wilderness"],
    keywords: ["tree", "dryad", "vine", "leaf", "forest", "root"],
  },
  {
    pattern:
      /\bbanshee\b|\bcentelha espectral\b|\batormentado\b|\bcadaver\b|\bcavaleiro da morte\b|\bdemilich\b|\bcarniceiro\b/,
    subDirs: ["creatures/unholy", "magic/death"],
    keywords: [
      "undead",
      "ghost",
      "skull",
      "skeleton",
      "wraith",
      "specter",
      "knight",
    ],
  },
  {
    pattern: /\bdemon|\bdiabrete\b|^nio bel$|^nio gritador$|\bo infernal\b/,
    subDirs: ["creatures/unholy"],
    keywords: ["demon", "imp", "horned", "fire"],
  },
  {
    pattern: /\babominavel\b|\bdevorador de intelecto\b|\babissal\b|\barraia\b/,
    subDirs: ["creatures/tentacles", "creatures/fish", "creatures/slimes"],
    keywords: ["tentacle", "octopus", "fish", "shark", "ray", "slime"],
  },
  {
    pattern:
      /\bbarghest\b|\bchacal\b|\bcentauro\b|\bo teleportador\b|\bcatoblepas\b|\bbehemoth\b|\bdesencantador\b|\bcelere\b/,
    subDirs: ["creatures/mammals"],
    keywords: ["wolf", "hound", "beast", "horse", "bull", "lion", "bear"],
  },
  {
    pattern:
      /\bbruxa\b|\bboglin\b|\btrasgo\b|\bdvergar\b|\bberbalang\b|\baiser\b|\bbauk\b|\bboolay\b/,
    subDirs: ["creatures/unholy", "creatures/magical", "environment/creatures"],
    keywords: ["goblin", "hag", "orc", "spirit", "demon", "fae", "construct"],
  },
];

// Regras PT -> EN para HABILIDADES
const ABILITY_RULES: RuleSpec[] = [
  {
    pattern: /\bvisao|\bolho|\bsentidos|\bdetectar|\bportas|\bouvir|\bolfato/,
    subDirs: ["magic/perception", "creatures/eyes"],
    keywords: ["eye", "vision", "ear", "sense", "reveal"],
  },
  {
    pattern: /\bataque pelas costas|\bataque furtivo|\bemboscada/,
    subDirs: ["skills/melee"],
    keywords: ["dagger", "strike", "blood", "backstab"],
  },
  {
    pattern: /\besconder|\bfurtiv|\bpassos leves|\binvisib|\bsombra/,
    subDirs: ["skills/movement", "magic/perception"],
    keywords: ["stealth", "shadow", "sneak", "foot", "boot", "run"],
  },
  {
    pattern: /\barmadilha/,
    subDirs: ["environment/traps", "skills/trades"],
    keywords: ["trap", "snare", "gear"],
  },
  {
    pattern: /\bfechadura|\bfurtar|\bgiria|\bdecifrar/,
    subDirs: ["skills/trades", "skills/social", "sundries/misc"],
    keywords: ["lock", "key", "hand", "coin", "scroll", "book"],
  },
  {
    pattern:
      /\bescalar|\bsalto|\bvoo|\bvoar|\bnadar|\brespiracao aquatica|\bmovimento|\bvelocidade|\bteleport/,
    subDirs: ["skills/movement", "magic/movement"],
    keywords: ["climb", "jump", "wing", "boot", "run", "swim", "water"],
  },
  {
    pattern: /\bveneno|\bpeconha|\bdoenca|\bvisgo|\bacido|\bnuvem/,
    subDirs: ["skills/toxins", "magic/acid"],
    keywords: ["poison", "acid", "venom", "toxic", "skull", "green"],
  },
  {
    pattern: /\bfogo|\bsopro|\bchama|\bcalor|\bmagma/,
    subDirs: ["magic/fire", "creatures/abilities"],
    keywords: ["fire", "flame", "breath", "burn"],
  },
  {
    pattern: /\bafastar mortos|\bexpulsar|\bsagrado|\bcura|\bbencao/,
    subDirs: ["magic/holy", "magic/life"],
    keywords: ["holy", "radiant", "cross", "light", "heal"],
  },
  {
    pattern: /\bmagia|\bfeitico|\bconjuracao|\barcan/,
    subDirs: ["magic/symbols", "magic/defensive", "magic/light"],
    keywords: ["rune", "spell", "magic", "orb", "wand", "book"],
  },
  {
    pattern:
      /\bintimidar|\bmedo|\bempatia|\bencantar|\bescravizar|\bchamado|\bgrito|\bguinch/,
    subDirs: ["skills/social", "magic/control", "creatures/abilities"],
    keywords: ["intimidate", "fear", "roar", "shout", "mind", "diplomacy"],
  },
  {
    pattern:
      /\barma|\bcombate|\bmarcial|\bataque|\bturbilhao|\bproeza|\bespecializacao|\bdominio|\bmordida|\bgarra|\bferrao|\bchifre|\bconstri/,
    subDirs: ["skills/melee", "creatures/claws", "creatures/abilities"],
    keywords: ["sword", "strike", "slash", "claw", "fang", "bite", "weapon"],
  },
  {
    pattern:
      /\bdefensiv|\bresistent|\bdestemido|\bvontade|\binstinto|\bimunidade|\bregeneracao/,
    subDirs: ["magic/defensive", "equipment/shield", "skills/wounds"],
    keywords: ["shield", "resist", "heart", "ward", "armor"],
  },
  {
    pattern:
      /\barco|\bflecha|\bdistancia|\bcacador|\brastrear|\bprofundidade|\bpedra|\bescultor/,
    subDirs: ["skills/ranged", "skills/targeting", "skills/trades"],
    keywords: ["bow", "arrow", "target", "track", "pick", "hammer", "compass"],
  },
];

// Overrides específicos para RAÇAS e CLASSES
const RACE_RULES: RuleSpec[] = [
  {
    pattern: /\banao\b/,
    subDirs: ["weapons/hammers", "weapons/axes"],
    keywords: ["hammer", "axe", "engraved"],
    preferMundane: true,
  },
  {
    pattern: /\bgnomo\b/,
    subDirs: ["commodities/gems", "tools/laboratory"],
    keywords: ["gem", "crystal", "gear", "tinker"],
  },
  {
    pattern: /\bmeio-elfo\b/,
    subDirs: ["magic/nature", "weapons/bows"],
    keywords: ["leaf", "bow", "star"],
  },
  {
    pattern: /\belfo\b/,
    subDirs: ["weapons/bows", "magic/nature"],
    keywords: ["longbow", "bow", "leaf"],
  },
  {
    pattern: /\bmeio-orc\b/,
    subDirs: ["weapons/axes", "creatures/claws"],
    keywords: ["axe", "battle", "tusk", "fang"],
  },
  {
    pattern: /\bpequenino\b/,
    subDirs: ["skills/movement", "weapons/slings", "equipment/feet"],
    keywords: ["sling", "boot", "stealth", "clover"],
  },
  {
    pattern: /\bhumano\b/,
    subDirs: ["environment/people", "equipment/shield"],
    keywords: ["shield", "crown", "crest", "knight"],
  },
];

const CLASS_RULES: RuleSpec[] = [
  {
    pattern: /\bbarbaro\b/,
    subDirs: ["weapons/axes", "skills/melee"],
    keywords: ["axe", "battle", "rage", "barbarian"],
  },
  {
    pattern: /\bbardo\b/,
    subDirs: ["tools/instruments"],
    keywords: ["lute", "harp", "instrument"],
  },
  {
    pattern: /\bcavaleiro\b/,
    subDirs: ["environment/people", "equipment/head"],
    keywords: ["cavalry", "knight", "helm", "lance"],
  },
  {
    pattern: /\bclerigo\b/,
    subDirs: ["environment/people", "magic/holy"],
    keywords: ["cleric", "holy", "mace", "cross"],
  },
  {
    pattern: /\bcombatente\b|\blutador\b/,
    subDirs: ["skills/melee", "weapons/swords"],
    keywords: ["sword", "crossed", "strike", "blade"],
  },
  {
    pattern: /\bdruida\b/,
    subDirs: ["magic/nature", "weapons/sickles"],
    keywords: ["leaf", "tree", "nature", "sickle", "oak"],
  },
  {
    pattern: /\bexplorador\b/,
    subDirs: ["environment/people", "weapons/bows"],
    keywords: ["archer", "bow", "compass", "track"],
  },
  {
    pattern: /\bilusionista\b/,
    subDirs: ["magic/perception", "magic/light"],
    keywords: ["eye", "illusion", "prism", "mirror", "mask"],
  },
  {
    pattern: /\bmago\b/,
    subDirs: ["weapons/staves", "magic/symbols", "sundries/books"],
    keywords: ["staff", "book", "spell", "rune", "wizard"],
  },
  {
    pattern: /\bpaladino\b/,
    subDirs: ["magic/holy", "equipment/shield"],
    keywords: ["shield", "paladin", "wings", "radiant", "sword"],
  },
  {
    pattern: /\btrapaceiro\b/,
    subDirs: ["weapons/daggers", "skills/trades"],
    keywords: ["dagger", "lock", "mask", "coin", "hood"],
  },
  {
    pattern: /\bassassino\b/,
    subDirs: ["skills/toxins", "weapons/daggers"],
    keywords: ["dagger", "poison", "skull", "blood", "blade"],
  },
];

// Modificadores de cor/material PT -> EN para refinar a escolha dentro da subpasta
const MODIFIER_TRANSLATIONS: Array<[RegExp, string[]]> = [
  [/\bpreto|\bnegro|\bpreta|\bnegra|\bsombri/, ["black", "dark"]],
  [/\bbranco|\bbranca|\bprata|\bpratead/, ["white", "silver", "grey"]],
  [/\bazul|\bgelo|\bagua/, ["blue", "ice", "teal"]],
  [/\bvermelho|\bvermelha|\bfogo|\bchama|\bmagma/, ["red", "orange", "fire"]],
  [/\bverde|\bveneno|\bfloresta|\bplanta/, ["green", "emerald"]],
  [/\bouro|\bdourado|\bamarelo|\bluz|\bsagrado/, ["gold", "yellow"]],
  [
    /\bbronze|\bcobre|\bmadeira|\bcouro|\bmarrom/,
    ["brown", "bronze", "wood", "leather"],
  ],
  [/\baco|\bferro|\bmetal|\bplatina/, ["steel", "iron", "grey"]],
  [/\broxo|\bvioleta|\barcan|\betere|\bespectral/, ["purple", "violet"]],
  [
    /\bpesad|\bgrande|\bduas maos|\bgigante/,
    ["heavy", "large", "great", "broad"],
  ],
  [/\bleve|\bpequen|\bcurt/, ["light", "small", "short", "simple"]],
];

export class CompendiumIconMatcher {
  private readonly icons: IndexedIcon[];
  private readonly iconSet: Set<string>;
  private readonly bySubDir: Map<string, IndexedIcon[]>;
  private readonly usageCount = new Map<string, number>();

  constructor(publicDir = resolve(process.cwd(), "public")) {
    const iconsRoot = join(publicDir, "new-icons");
    this.icons = scanIcons(iconsRoot);
    this.iconSet = new Set(this.icons.map((i) => i.relPath));
    this.bySubDir = new Map();
    for (const icon of this.icons) {
      const list = this.bySubDir.get(icon.subDir) ?? [];
      list.push(icon);
      this.bySubDir.set(icon.subDir, list);
    }
  }

  get totalIcons(): number {
    return this.icons.length;
  }

  exists(relPath: string): boolean {
    return this.iconSet.has(relPath);
  }

  match(entity: MatchableEntity): string | null {
    if (!TARGET_ICON_CATEGORIES.has(entity.category)) {
      return null;
    }

    const normName = normalizeText(entity.name);
    const fullContext = normalizeText(
      [
        entity.name,
        entity.shortDescription ?? "",
        entity.type ?? "",
        entity.effect ?? "",
        entity.biome ?? "",
        ...(entity.tags ?? []),
      ].join(" "),
    );

    // Camada 1: Override exato por nome
    const exactOverride = EXACT_NAME_OVERRIDES[normName];
    if (exactOverride && this.iconSet.has(exactOverride)) {
      this.recordUsage(exactOverride);
      return exactOverride;
    }

    // Extrair modificadores de cor/material/tamanho do texto em PT
    const modifiers: string[] = [];
    for (const [regex, enTokens] of MODIFIER_TRANSLATIONS) {
      if (regex.test(normName) || regex.test(fullContext)) {
        modifiers.push(...enTokens);
      }
    }

    // Camada 2: Selecionar regras por categoria
    let rule: RuleSpec | undefined;
    let fallbackSubDirs: string[] = [];
    let preferMundane = false;

    if (entity.category === "itens") {
      preferMundane = true;
      rule =
        ITEM_RULES.find((r) => r.pattern.test(normName)) ??
        ITEM_RULES.find((r) => r.pattern.test(fullContext));
      const itemType = normalizeText(entity.type ?? "");
      fallbackSubDirs = ITEM_TYPE_FALLBACK_SUBDIRS[itemType] ?? [
        "sundries/misc",
        "tools/hand",
      ];
    } else if (entity.category === "feitiços") {
      rule =
        SPELL_RULES.find((r) => r.pattern.test(normName)) ??
        SPELL_RULES.find((r) => r.pattern.test(fullContext));
      const spellType = normalizeText(entity.type ?? "");
      if (spellType === "clerigo")
        fallbackSubDirs = ["magic/holy", "magic/life"];
      else if (spellType === "druida")
        fallbackSubDirs = ["magic/nature", "magic/earth"];
      else if (spellType === "ilusionista")
        fallbackSubDirs = ["magic/perception", "magic/light", "magic/control"];
      else fallbackSubDirs = ["magic/symbols", "magic/light", "magic/fire"];
    } else if (entity.category === "monstros") {
      rule =
        MONSTER_RULES.find((r) => r.pattern.test(normName)) ??
        MONSTER_RULES.find((r) => r.pattern.test(fullContext));
      fallbackSubDirs = [
        "creatures/abilities",
        "creatures/magical",
        "creatures/mammals",
        "creatures/unholy",
      ];
    } else if (entity.category === "habilidades") {
      rule =
        ABILITY_RULES.find((r) => r.pattern.test(normName)) ??
        ABILITY_RULES.find((r) => r.pattern.test(fullContext));
      const abType = normalizeText(entity.type ?? "");
      if ((entity.tags ?? []).includes("monstro")) {
        fallbackSubDirs = [
          "creatures/abilities",
          "creatures/claws",
          "skills/melee",
        ];
      } else if (abType.includes("mago") || abType.includes("ilusionista")) {
        fallbackSubDirs = ["magic/symbols", "magic/perception"];
      } else if (abType.includes("clerigo") || abType.includes("paladino")) {
        fallbackSubDirs = ["magic/holy", "magic/defensive"];
      } else if (abType.includes("druida")) {
        fallbackSubDirs = ["magic/nature"];
      } else {
        fallbackSubDirs = [
          "skills/melee",
          "skills/movement",
          "skills/social",
          "skills/trades",
        ];
      }
    } else if (entity.category === "raças") {
      rule = RACE_RULES.find((r) => r.pattern.test(normName));
      fallbackSubDirs = ["environment/people", "equipment/head"];
    } else if (entity.category === "classes") {
      rule = CLASS_RULES.find((r) => r.pattern.test(normName));
      fallbackSubDirs = ["environment/people", "skills/melee"];
    }

    const targetSubDirs = rule ? rule.subDirs : fallbackSubDirs;
    const primaryKeywords = rule ? rule.keywords : [];
    const secondaryKeywords = [...(rule?.secondary ?? []), ...modifiers];
    const mundaneBias = rule?.preferMundane ?? preferMundane;

    const chosen = this.pickBestIcon(
      targetSubDirs,
      primaryKeywords,
      secondaryKeywords,
      mundaneBias,
    );

    if (chosen) {
      this.recordUsage(chosen.relPath);
      return chosen.relPath;
    }

    return null;
  }

  private pickBestIcon(
    subDirs: string[],
    primaryKeywords: string[],
    secondaryKeywords: string[],
    preferMundane: boolean,
  ): IndexedIcon | null {
    const candidates: IndexedIcon[] = [];
    for (const dir of subDirs) {
      const list = this.bySubDir.get(dir);
      if (list) candidates.push(...list);
    }

    const pool = candidates.length > 0 ? candidates : this.icons;
    let best: IndexedIcon | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;

    const primaryDir = subDirs[0] ?? "";

    for (const icon of pool) {
      let score = 0;

      // Bônus por estar na subpasta principal da regra
      if (icon.subDir === primaryDir) {
        score += 20;
      }

      // Palavras-chave primárias (peso forte)
      for (const kw of primaryKeywords) {
        if (icon.tokens.has(kw)) {
          score += 35;
        } else if (icon.baseName.includes(kw)) {
          score += 22;
        }
      }

      // Palavras-chave secundárias e modificadores de cor/material
      for (const kw of secondaryKeywords) {
        if (icon.tokens.has(kw)) {
          score += 10;
        } else if (icon.baseName.includes(kw)) {
          score += 5;
        }
      }

      // Itens mundanos preferem ícones sóbrios em vez de versões brilhantes/lava/neon
      if (preferMundane) {
        if (icon.isElementalOrGlowing) score -= 12;
        if (
          icon.tokens.has("simple") ||
          icon.tokens.has("steel") ||
          icon.tokens.has("wood") ||
          icon.tokens.has("brown") ||
          icon.tokens.has("iron") ||
          icon.tokens.has("grey")
        ) {
          score += 4;
        }
      }

      // Penalidade de reuso suave para evitar dezenas de entidades com o mesmo ícone
      const used = this.usageCount.get(icon.relPath) ?? 0;
      score -= used * 6;

      if (score > bestScore) {
        bestScore = score;
        best = icon;
      }
    }

    return best;
  }

  private recordUsage(relPath: string) {
    this.usageCount.set(relPath, (this.usageCount.get(relPath) ?? 0) + 1);
  }
}
