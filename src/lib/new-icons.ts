export interface NewIconSubcategory {
  name: string;
  files: string[];
}

export interface NewIconCategory {
  name: string;
  subcategories: NewIconSubcategory[];
  count: number;
}

export interface NewIconsCatalog {
  categories: NewIconCategory[];
  totalCount: number;
}

export const CATEGORY_LABELS: Record<string, string> = {
  commodities: "Recursos",
  consumables: "Consumíveis",
  containers: "Recipientes",
  creatures: "Criaturas",
  environment: "Ambiente",
  equipment: "Equipamentos",
  magic: "Magia",
  skills: "Habilidades",
  sundries: "Diversos",
  tools: "Ferramentas",
  weapons: "Armas",
};

export const SUBCATEGORY_LABELS: Record<string, string> = {
  abilities: "Habilidades",
  acid: "Ácido",
  air: "Ar",
  ammunition: "Munição",
  amphibians: "Anfíbios",
  artillery: "Artilharia",
  axes: "Machados",
  back: "Costas / Capas",
  bags: "Bolsas e Mochilas",
  barrels: "Barris",
  biological: "Biológico",
  birds: "Aves",
  bones: "Ossos",
  books: "Livros",
  bows: "Arcos",
  boxes: "Caixas",
  chest: "Peitoral / Baús",
  claws: "Garras",
  cloth: "Tecido",
  clubs: "Clavas",
  control: "Controle",
  cooking: "Culinária",
  creatures: "Criaturas",
  crossbows: "Bestas",
  currency: "Moedas",
  daggers: "Adagas",
  death: "Morte",
  defensive: "Defesa",
  documents: "Documentos",
  drinks: "Bebidas",
  earth: "Terra",
  eggs: "Ovos",
  eyes: "Olhos",
  fasteners: "Fixadores",
  feet: "Pés / Botas",
  finger: "Anéis",
  fire: "Fogo",
  fish: "Peixes",
  fishing: "Pesca",
  fist: "Punhos",
  flags: "Bandeiras",
  flowers: "Flores",
  food: "Comida",
  fruit: "Frutas",
  gaming: "Jogos",
  gems: "Gemas",
  grains: "Grãos",
  guns: "Armas de Fogo",
  hammers: "Martelos",
  hand: "Mãos / Luvas",
  head: "Cabeça / Elmos",
  holy: "Sagrado",
  instruments: "Instrumentos",
  invertebrates: "Invertebrados",
  kitchenware: "Utensílios",
  laboratory: "Laboratório",
  leather: "Couro",
  leg: "Pernas",
  life: "Vida",
  light: "Luz",
  lightning: "Raio",
  lights: "Iluminação",
  maces: "Maças",
  magical: "Mágicas",
  mammals: "Mamíferos",
  materials: "Materiais",
  meat: "Carnes",
  melee: "Corpo a Corpo",
  metal: "Metal",
  misc: "Outros",
  movement: "Movimento",
  mushrooms: "Cogumelos",
  nature: "Natureza",
  nautical: "Náutico",
  navigation: "Navegação",
  neck: "Pescoço / Amuletos",
  nuts: "Nozes",
  people: "Pessoas",
  perception: "Percepção",
  plants: "Plantas",
  polearms: "Armas de Haste",
  potions: "Poções",
  ranged: "Distância",
  reptiles: "Répteis",
  scribal: "Escrita",
  scrolls: "Pergaminhos",
  settlement: "Assentamentos",
  shield: "Escudos",
  shoulder: "Ombros",
  sickles: "Foices",
  slimes: "Limos",
  slings: "Fundas",
  smithing: "Ferraria",
  social: "Social",
  sonic: "Sônico",
  staves: "Cajados",
  stone: "Pedra",
  survival: "Sobrevivência",
  swords: "Espadas",
  symbols: "Símbolos",
  targeting: "Mira",
  tech: "Tecnologia",
  tentacles: "Tentáculos",
  thrown: "Arremesso",
  time: "Tempo",
  toxins: "Toxinas",
  trades: "Ofícios",
  traps: "Armadilhas",
  treasure: "Tesouros",
  unholy: "Profano",
  vegetable: "Vegetais",
  waist: "Cintura / Cintos",
  wands: "Varinhas",
  water: "Água",
  webs: "Teias",
  wilderness: "Natureza Selvagem",
  wood: "Madeira",
  wounds: "Ferimentos",
  wrist: "Pulsos / Braçadeiras",
};

export function formatFolderName(name: string): string {
  if (!name) return "Geral";
  return name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? formatFolderName(category);
}

export function getSubcategoryLabel(
  subcategory: string,
  category?: string,
): string {
  if (!subcategory) return "Geral";
  if (subcategory === "chest" && category === "containers") {
    return "Baús";
  }
  if (subcategory === "chest" && category === "equipment") {
    return "Peitoral";
  }
  if (subcategory === "hand" && category === "tools") {
    return "Ferramentas Manuais";
  }
  if (subcategory === "hand" && category === "equipment") {
    return "Mãos / Luvas";
  }
  return SUBCATEGORY_LABELS[subcategory] ?? formatFolderName(subcategory);
}

export function buildNewIconPath(
  category: string,
  subcategory: string,
  file: string,
): string {
  const parts = ["/new-icons"];
  if (category) parts.push(category);
  if (subcategory) parts.push(subcategory);
  parts.push(file);
  return parts.join("/");
}

export function formatIconFileName(file: string): string {
  const lastSegment = file.split("/").pop() ?? file;
  const withoutExt = lastSegment.replace(/\.[^.]+$/, "");
  return withoutExt.replace(/[-_]+/g, " ");
}
