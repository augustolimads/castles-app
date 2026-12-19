// Dados do jogo baseados no HTML original

export interface CharacterAttributes {
  forca: number;
  inteligencia: number;
  sabedoria: number;
  destreza: number;
  constituicao: number;
  carisma: number;
}

// Bônus raciais para cada raça
export const racialBonuses: Record<string, Partial<CharacterAttributes>> = {
  humano: {
    forca: 0,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 0,
    constituicao: 0,
    carisma: 0,
  },
  elfo: {
    forca: 0,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 1,
    constituicao: -1,
    carisma: 0,
  },
  anao: {
    forca: 0,
    inteligencia: 0,
    sabedoria: 0,
    destreza: -1,
    constituicao: 1,
    carisma: 0,
  },
  pequenino: {
    forca: -1,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 1,
    constituicao: 0,
    carisma: 0,
  },
  gnomo: {
    forca: -1,
    inteligencia: 1,
    sabedoria: 0,
    destreza: 0,
    constituicao: 0,
    carisma: 0,
  },
  "meio-elfo-humano": {
    forca: 0,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 0,
    constituicao: 0,
    carisma: 0,
  },
  "meio-elfo-elfo": {
    forca: 0,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 1,
    constituicao: -1,
    carisma: 0,
  },
  "meio-orc": {
    forca: 1,
    inteligencia: 0,
    sabedoria: 0,
    destreza: 0,
    constituicao: 1,
    carisma: -2,
  },
};

// Faixas etárias
export type AgeCategory =
  | "Adolescente"
  | "Jovem"
  | "Adulto"
  | "Meia-idade"
  | "Idoso";

// Ranges de d12 para cada classe (mapeamento de resultado do d12 para a categoria)
export const ageRangesByClass: Record<string, (roll: number) => AgeCategory> = {
  barbaro: (roll: number) => {
    if (roll <= 4) return "Adolescente";
    if (roll <= 8) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  bardo: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll <= 5) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  cavaleiro: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll <= 5) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  clerigo: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll <= 3) return "Jovem";
    if (roll <= 7) return "Adulto";
    if (roll <= 10) return "Meia-idade";
    return "Idoso";
  },
  combatente: (roll: number) => {
    if (roll <= 3) return "Adolescente";
    if (roll <= 7) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  druida: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll === 2) return "Jovem";
    if (roll <= 6) return "Adulto";
    if (roll <= 10) return "Meia-idade";
    return "Idoso";
  },
  explorador: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll <= 5) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  ilusionista: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll === 2) return "Jovem";
    if (roll <= 5) return "Adulto";
    if (roll <= 9) return "Meia-idade";
    return "Idoso";
  },
  lutador: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll <= 5) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  mago: (roll: number) => {
    if (roll === 1) return "Adolescente";
    if (roll === 2) return "Jovem";
    if (roll <= 5) return "Adulto";
    if (roll <= 9) return "Meia-idade";
    return "Idoso";
  },
  paladino: (roll: number) => {
    if (roll <= 3) return "Adolescente";
    if (roll <= 7) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  trapaceiro: (roll: number) => {
    if (roll <= 4) return "Adolescente";
    if (roll <= 8) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
  assassino: (roll: number) => {
    if (roll <= 4) return "Adolescente";
    if (roll <= 8) return "Jovem";
    if (roll <= 10) return "Adulto";
    if (roll === 11) return "Meia-idade";
    return "Idoso";
  },
};

// Função para gerar faixa etária
export function generateAgeCategory(characterClass: string): AgeCategory {
  const ageFunction = ageRangesByClass[characterClass];
  if (!ageFunction) {
    // Fallback para classe não encontrada (usar combatente)
    return ageRangesByClass.combatente(Math.floor(Math.random() * 12) + 1);
  }

  const roll = Math.floor(Math.random() * 12) + 1; // 1d12
  return ageFunction(roll);
}

// Faixas de altura
export type HeightCategory =
  | "muito baixo"
  | "baixo"
  | "médio"
  | "alto"
  | "muito alto";

// Ranges de d12 para cada raça (mapeamento de resultado do d12 para a categoria de altura)
export const heightRangesByRace: Record<
  string,
  (roll: number) => HeightCategory | null
> = {
  elfo: (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll <= 6) return "baixo";
    if (roll <= 10) return "médio";
    if (roll === 11) return "alto";
    return "muito alto";
  },
  anao: (roll: number) => {
    if (roll <= 4) return "muito baixo";
    if (roll <= 11) return "baixo";
    return "médio";
  },
  humano: (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll <= 4) return "baixo";
    if (roll <= 8) return "médio";
    if (roll <= 11) return "alto";
    return "muito alto";
  },
  pequenino: (roll: number) => {
    if (roll <= 7) return "muito baixo";
    return "baixo";
  },
  gnomo: (roll: number) => {
    if (roll <= 7) return "muito baixo";
    return "baixo";
  },
  "meio-elfo": (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll <= 4) return "baixo";
    if (roll <= 9) return "médio";
    if (roll <= 11) return "alto";
    return "muito alto";
  },
  "meio-elfo-humano": (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll <= 4) return "baixo";
    if (roll <= 9) return "médio";
    if (roll <= 11) return "alto";
    return "muito alto";
  },
  "meio-elfo-elfo": (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll <= 4) return "baixo";
    if (roll <= 9) return "médio";
    if (roll <= 11) return "alto";
    return "muito alto";
  },
  "meio-orc": (roll: number) => {
    if (roll === 1) return "muito baixo";
    if (roll === 2) return "baixo";
    if (roll <= 5) return "médio";
    if (roll <= 9) return "alto";
    return "muito alto";
  },
};

// Função para gerar categoria de altura
export function generateHeightCategory(race: string): HeightCategory {
  const heightFunction = heightRangesByRace[race];
  if (!heightFunction) {
    // Fallback para raça não encontrada (usar humano)
    const roll = Math.floor(Math.random() * 12) + 1; // 1d12
    return heightRangesByRace.humano(roll) || "médio";
  }

  const roll = Math.floor(Math.random() * 12) + 1; // 1d12
  return heightFunction(roll) || "médio";
}

// Faixas de peso
export type WeightCategory = "magro" | "em forma" | "robusto" | "gordo";

// Ranges de d12 para cada raça (mapeamento de resultado do d12 para a categoria de peso)
export const weightRangesByRace: Record<
  string,
  (roll: number) => WeightCategory | null
> = {
  elfo: (roll: number) => {
    if (roll <= 7) return "magro";
    if (roll <= 11) return "em forma";
    return "robusto";
  },
  anao: (roll: number) => {
    if (roll <= 3) return "em forma";
    if (roll <= 8) return "robusto";
    return "gordo";
  },
  humano: (roll: number) => {
    if (roll <= 3) return "magro";
    if (roll <= 7) return "em forma";
    if (roll <= 11) return "robusto";
    return "gordo";
  },
  pequenino: (roll: number) => {
    if (roll <= 2) return "magro";
    if (roll <= 5) return "em forma";
    if (roll <= 9) return "robusto";
    return "gordo";
  },
  gnomo: (roll: number) => {
    if (roll <= 7) return "magro";
    if (roll <= 10) return "em forma";
    if (roll === 11) return "robusto";
    return "gordo";
  },
  "meio-elfo": (roll: number) => {
    if (roll <= 4) return "magro";
    if (roll <= 9) return "em forma";
    if (roll <= 11) return "robusto";
    return "gordo";
  },
  "meio-elfo-humano": (roll: number) => {
    if (roll <= 4) return "magro";
    if (roll <= 9) return "em forma";
    if (roll <= 11) return "robusto";
    return "gordo";
  },
  "meio-elfo-elfo": (roll: number) => {
    if (roll <= 4) return "magro";
    if (roll <= 9) return "em forma";
    if (roll <= 11) return "robusto";
    return "gordo";
  },
  "meio-orc": (roll: number) => {
    if (roll <= 3) return "magro";
    if (roll <= 7) return "em forma";
    if (roll <= 11) return "robusto";
    return "gordo";
  },
};

// Função para gerar categoria de peso
export function generateWeightCategory(race: string): WeightCategory {
  const weightFunction = weightRangesByRace[race];
  if (!weightFunction) {
    // Fallback para raça não encontrada (usar humano)
    const roll = Math.floor(Math.random() * 12) + 1; // 1d12
    return weightRangesByRace.humano(roll) || "em forma";
  }

  const roll = Math.floor(Math.random() * 12) + 1; // 1d12
  return weightFunction(roll) || "em forma";
}

// Lista de traços marcantes
export const distinctiveTraits = [
  "Peludo",
  "Sem pelos",
  "Tatuado",
  "Cicatriz aparente",
  "Múltiplas cicatrizes",
  "Marcas de espinha",
  "Muitos sinais",
  "Sardas",
  "Sinal no rosto",
  "Marca de nascença",
  "Vitiligo",
  "Pele muito lisa",
  "Pele rachada/ressecada",
  "Pele avermelhada constante",
  "Veias muito aparentes",
  "Queimadura visível",
  "Pele com brilho incomum",
  "Olhos animalescos",
  "Cor de olho incomum",
  "Heterocromia",
  "Olhos tristes",
  "Olhos cansados",
  "Olhos alegres",
  "Olhos atormentados",
  "Olhos grandes",
  "Olhos pequenos",
  "Olhos fundos",
  "Olhos saltados",
  "Olhar intenso",
  "Olhar distante",
  "Olhos semicerrados",
  "Tremor no olhar",
  "Olheiras profundas",
  "Um olho cego",
  "Pisca excessivamente",
  "Pouco cabelo",
  "Careca",
  "Cor de cabelo incomum",
  "Duas cores de cabelo",
  "Cabelo muito longo",
  "Cabelo extremamente curto",
  "Cabelo sempre bagunçado",
  "Cabelo perfeitamente arrumado",
  "Cabelo oleoso",
  "Cabelo ressecado",
  "Cabelo cacheado extremo",
  "Cabelo liso extremo",
  "Sobrancelha grossa",
  "Monocelha",
  "Sobrancelhas finíssimas",
  "Sem Sobrancelhas",
  "Falhas no cabelo",
  "Dentes tronchos",
  "Dentes proeminentes",
  "Banguela",
  "Dentes muito brancos",
  "Dentes escurecidos",
  "Nariz distinto",
  "Nariz torto",
  "Nariz grande",
  "Nariz pequeno",
  "Orelha grande",
  "Orelha pequena",
  "Orelha rasgada",
  "Boca grande",
  "Boca pequena",
  "Testa grande",
  "Bochecha grande",
  "Queixo pontudo",
  "Queixo retraído",
  "Mandíbula muito marcada",
  "Membros longos demais",
  "Membros curtos",
  "Postura torta",
  "Postura rígida",
  "Anda mancando",
  "Ombros caídos",
  "Dedo faltando",
  "Dedo extra",
  "Tremor nas mãos",
  "Cicatriz ritualística",
  "Cheiro marcante",
  "Voz rouca",
  "Voz muito suave",
  "Risada estranha",
] as const;

// Função para gerar traço marcante aleatório
export function generateDistinctiveTrait(): string {
  const randomIndex = Math.floor(Math.random() * distinctiveTraits.length);
  return distinctiveTraits[randomIndex];
}

// Fórmulas de pontos de vida por classe
export const hpFormula: Record<string, string> = {
  assassino: "1d6",
  barbaro: "1d12",
  bardo: "1d10",
  cavaleiro: "1d10",
  clerigo: "1d8",
  combatente: "1d10",
  druida: "1d8",
  explorador: "1d10",
  ilusionista: "1d4",
  lutador: "1d12",
  mago: "1d4",
  paladino: "1d10",
  trapaceiro: "1d6",
};

// Fórmulas de tesouro inicial por classe
export const treasureFormula: Record<string, string> = {
  assassino: "3d4",
  barbaro: "2d4",
  bardo: "3d4",
  cavaleiro: "6d4",
  clerigo: "2d10",
  combatente: "3d8",
  druida: "2d10",
  explorador: "3d8",
  ilusionista: "1d10",
  lutador: "2d4",
  mago: "1d10",
  paladino: "6d4",
  trapaceiro: "3d4",
};

// Atributos prime por classe
export const primeAttributes: Record<string, string[]> = {
  assassino: ["destreza"],
  barbaro: ["constituicao"],
  bardo: ["carisma"],
  cavaleiro: ["carisma"],
  clerigo: ["sabedoria"],
  combatente: ["forca"],
  druida: ["sabedoria"],
  explorador: ["forca"],
  ilusionista: ["inteligencia"],
  lutador: ["constituicao"],
  mago: ["inteligencia"],
  paladino: ["carisma"],
  trapaceiro: ["destreza"],
};

// Função para normalizar nome da classe para busca nos dados
export function normalizeClassName(className: string): string {
  return className
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove acentos
    .trim();
}

// Função para calcular modificador de atributo (Livro do Jogador, p. 13)
export function calculateModifier(score: number): number {
  if (score <= 1) return -4;
  if (score <= 3) return -3;
  if (score <= 5) return -2;
  if (score <= 8) return -1;
  if (score <= 12) return 0;
  if (score <= 15) return 1;
  if (score <= 17) return 2;
  return 3;
}

export type HpGenerationRule = "standard" | "max" | "best-of-con";

// Dados base de nível 1 e 2 das 13 classes (Livro do Jogador, 10ª impressão)
export const classLevelFallback: Record<
  string,
  { attackBonus: number; nextLevelXp: number; hitDieSides: number }
> = {
  assassino: { attackBonus: 0, nextLevelXp: 1751, hitDieSides: 6 },
  barbaro: { attackBonus: 0, nextLevelXp: 2101, hitDieSides: 12 },
  bardo: { attackBonus: 0, nextLevelXp: 1501, hitDieSides: 10 },
  cavaleiro: { attackBonus: 0, nextLevelXp: 2251, hitDieSides: 10 },
  clerigo: { attackBonus: 0, nextLevelXp: 2251, hitDieSides: 8 },
  combatente: { attackBonus: 1, nextLevelXp: 2001, hitDieSides: 10 },
  druida: { attackBonus: 0, nextLevelXp: 2001, hitDieSides: 8 },
  explorador: { attackBonus: 0, nextLevelXp: 2251, hitDieSides: 10 },
  ilusionista: { attackBonus: 0, nextLevelXp: 2601, hitDieSides: 4 },
  lutador: { attackBonus: 0, nextLevelXp: 1751, hitDieSides: 12 },
  mago: { attackBonus: 0, nextLevelXp: 2601, hitDieSides: 4 },
  paladino: { attackBonus: 0, nextLevelXp: 2701, hitDieSides: 10 },
  trapaceiro: { attackBonus: 0, nextLevelXp: 1251, hitDieSides: 6 },
};

export const raceDisplayNames: Record<string, string> = {
  humano: "Humano",
  anao: "Anão",
  elfo: "Elfo",
  gnomo: "Gnomo",
  pequenino: "Pequenino",
  "meio-elfo-humano": "Meio-Elfo (Humano)",
  "meio-elfo-elfo": "Meio-Elfo (Elfo)",
  "meio-orc": "Meio-Orc",
};

export function getRaceDisplayName(raceId: string): string {
  return raceDisplayNames[raceId] || raceId;
}

// Feitiços inatos de nível 0 do Gnomo (Livro do Jogador, p. 92)
export const gnomeInnateSpells = [
  "Orbes dançantes",
  "Som fantasma",
  "Prestidigitação",
] as const;

export const arcaneGrimoireClasses = new Set(["mago", "ilusionista"]);
export const divineCasterClasses = new Set(["clerigo", "druida"]);

export interface Level1SpellSlotInfo {
  level0: number;
  level1: number;
  hasBonusLevel1: boolean;
  usesGrimoire: boolean;
  bonusAttribute: keyof CharacterAttributes;
}

export function getLevel1SpellSlots(
  classId: string,
  attributes: CharacterAttributes,
): Level1SpellSlotInfo | null {
  if (classId === "mago" || classId === "ilusionista") {
    const hasBonusLevel1 = attributes.inteligencia >= 13;
    return {
      level0: 4,
      level1: 2 + (hasBonusLevel1 ? 1 : 0),
      hasBonusLevel1,
      usesGrimoire: true,
      bonusAttribute: "inteligencia",
    };
  }

  if (classId === "clerigo" || classId === "druida") {
    const hasBonusLevel1 = attributes.sabedoria >= 13;
    return {
      level0: 3,
      level1: 1 + (hasBonusLevel1 ? 1 : 0),
      hasBonusLevel1,
      usesGrimoire: false,
      bonusAttribute: "sabedoria",
    };
  }

  return null;
}

export function getHitDieSides(classId: string): number {
  const fallback = classLevelFallback[classId]?.hitDieSides;
  if (fallback) return fallback;
  const formula = hpFormula[classId];
  const match = formula?.match(/d(\d+)/i);
  return match ? Number.parseInt(match[1], 10) : 8;
}

export function calculateStartingAc(
  raceId: string,
  classId: string,
  dexScore: number,
): number {
  const baseAc = classId === "lutador" ? 11 : 10;
  const dexMod = calculateModifier(dexScore);
  const halfOrcUnarmoredBonus = raceId === "meio-orc" ? 1 : 0;
  return baseAc + dexMod + halfOrcUnarmoredBonus;
}

export function getStartingMovement(raceId: string, classId: string): string {
  if (classId === "lutador") return "35ft";
  if (["anao", "gnomo", "pequenino"].includes(raceId)) return "20ft";
  return "30ft";
}

export function calculateEncumbranceRating(
  strScore: number,
  isStrPrime: boolean,
  isConPrime: boolean,
): number {
  return strScore + (isStrPrime ? 3 : 0) + (isConPrime ? 3 : 0);
}

export function getStartingLanguages(
  raceId: string,
  classId: string,
  intScore: number,
): string {
  const languages: string[] = ["Comum"];

  switch (raceId) {
    case "anao":
      languages.push("Anão");
      break;
    case "elfo":
      languages.push("Élfico");
      break;
    case "gnomo":
      languages.push("Gnomo");
      break;
    case "pequenino":
      languages.push("Pequenino");
      break;
    case "meio-elfo-humano":
    case "meio-elfo-elfo":
      languages.push(
        "Élfico (+3 entre Anão, Gnomo, Goblinóide, Pequenino, Orc)",
      );
      break;
    case "meio-orc":
      languages.push("Orc", "Goblinóide");
      break;
    default:
      break;
  }

  if (classId === "druida") {
    languages.push("Druídico");
  }

  const extraByInt = Math.max(0, calculateModifier(intScore));
  if (extraByInt > 0) {
    languages.push(
      `+${extraByInt} idioma${extraByInt > 1 ? "s" : ""} extra${extraByInt > 1 ? "s" : ""} (INT)`,
    );
  }

  return languages.join(", ");
}

// Magias por classe
export const spellsByClass = {
  clerigo: {
    0: [
      "Criar água",
      "descobrir veneno",
      "discernir disposição",
      "discernir magia",
      "luz",
      "primeiros socorros",
      "purificar",
      "resistir ao frio/calor",
    ],
    1: [
      "abençoar",
      "abençoar água",
      "comando",
      "curar ferimentos leves",
      "descobrir portas secretas",
      "escudo divino",
      "manto invisível à mortos-vivos",
      "proteção contra disposição",
      "remover medo",
      "resistir a um elemento",
      "revelar mortos-vivos",
      "santuário",
      "tempestade sonora",
    ],
  },
  druida: {
    0: [
      "Conhecer o caminho",
      "Criar água",
      "descobrir veneno",
      "discernir disposição",
      "luz",
      "primeiros socorros",
      "purificar",
      "resistir ao frio/calor",
    ],
    1: [
      "Acalmar animais",
      "Alarme",
      "Aura das fadas",
      "Bom fruto",
      "Bordão mágico",
      "Descobrir armadilhas e poços",
      "Descobrir portas secretas",
      "Elo animal",
      "Funda mágica",
      "Invisibilidade a animais",
      "Obscurecer com névoa",
      "Passo da trilha selvagem",
      "Vegetação enredadora",
    ],
  },
  mago: {
    0: [
      "Abrir/fechar",
      "Alcance arcano",
      "Consertar",
      "Descobrir veneno",
      "Discernir magia",
      "Luz",
      "Mensagem",
      "Orbes dançantes",
      "Prestidigitação",
      "Resistir ao frio/calor",
      "Runa arcana",
      "Som fantasma",
    ],
    1: [
      "Alterar-se menor",
      "Alterar tamanho",
      "Apagar",
      "Armadura arcana",
      "Chamas ardentes",
      "Choque",
      "Compreensão",
      "Decifrar escrita arcana",
      "Disco flutuante",
      "Encantar humanóide",
      "Escudo",
      "Identificar",
      "Invocar familiar",
      "Leve como uma pena",
      "Mísseis arcanos",
      "Passo da aranha",
      "Proteção contra disposição",
      "Salto",
      "Servo invisível",
      "Sono",
      "Travar barras ou portão",
    ],
  },
  ilusionista: {
    0: [
      "Consertar",
      "Discernir ilusão",
      "Glamour arcano",
      "Influenciar",
      "Luz",
      "Marca do dragão",
      "Mensagem",
      "Orbes dançantes",
      "Prestidigitação",
      "Primeiros socorros",
      "Runa arcana",
      "Som fantasma",
    ],
    1: [
      "Açoite sombrio menor",
      "Alterar-se menor",
      "Apagar",
      "Armadura arcana",
      "Armadura do dragão",
      "Atordoar",
      "Aura indetectável",
      "Cães ilusórios",
      "Cores",
      "Decifrar escrita arcana",
      "Encantar humanóide",
      "Força temporária de Ward",
      "Hipnotismo",
      "Ilusão",
      "Ilusão silenciosa",
      "Imagem de dragão",
      "Nublar visão",
      "Obscurecer com névoa",
      "reflexo feérico",
      "Trevas",
      "Ventriloquismo",
      "Ver o invisível",
    ],
  },
};

// Quantidade base de espaços de magia no 1º nível por classe (sem bônus de atributo)
export const spellCount: Record<string, Record<number, number>> = {
  clerigo: { 0: 3, 1: 1 },
  druida: { 0: 3, 1: 1 },
  mago: { 0: 4, 1: 2 },
  ilusionista: { 0: 4, 1: 2 },
};
