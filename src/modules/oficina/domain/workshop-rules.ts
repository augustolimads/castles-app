import type { ItemClassification } from "@/modules/fichas/types";

export type WorkshopTabId =
  | "forja"
  | "pocoes"
  | "pergaminhos"
  | "magicos"
  | "feiticos";

/* -------------------------------------------------------------------------- */
/*  1. FORJA & MELHORAMENTOS (GGC Cap. 3, Cap. 4, Cap. 9, Cap. 16 + LJ + M&T) */
/* -------------------------------------------------------------------------- */

export type ForgeUpgradeId =
  | "pratear"
  | "obra-prima"
  | "obra-prima-superior"
  | "adamantina"
  | "mitral"
  | "plumadeira"
  | "afiar"
  | "reparo"
  | "adepto";

export type MasterworkWeaponChoice = "attack" | "damage";

export type RepairKindId =
  | "armadura-leve"
  | "armadura-medio"
  | "armadura-pesado"
  | "cabo"
  | "endireitar-lamina"
  | "besta"
  | "fivelas-correias"
  | "remendo-roupas"
  | "botas-sapatos";

export interface RepairKindOption {
  id: RepairKindId;
  label: string;
  ruleText: string;
  mode: "fraction" | "fixed";
  value: number; // fraction of original gold OR fixed gold (po)
}

export const REPAIR_KIND_OPTIONS: readonly RepairKindOption[] = [
  {
    id: "armadura-leve",
    label: "Armadura — Dano Leve",
    ruleText: "⅓ do custo original",
    mode: "fraction",
    value: 1 / 3,
  },
  {
    id: "armadura-medio",
    label: "Armadura — Dano Médio",
    ruleText: "½ do custo original",
    mode: "fraction",
    value: 0.5,
  },
  {
    id: "armadura-pesado",
    label: "Armadura — Dano Pesado",
    ruleText: "¾ do custo original",
    mode: "fraction",
    value: 0.75,
  },
  {
    id: "cabo",
    label: "Substituir Cabo",
    ruleText: "¼ do custo original",
    mode: "fraction",
    value: 0.25,
  },
  {
    id: "endireitar-lamina",
    label: "Endireitar Lâmina",
    ruleText: "10 pp (1 PO)",
    mode: "fixed",
    value: 1,
  },
  {
    id: "besta",
    label: "Reparo de Besta",
    ruleText: "10 PO",
    mode: "fixed",
    value: 10,
  },
  {
    id: "fivelas-correias",
    label: "Fivelas e Correias",
    ruleText: "1 pp (0,1 PO) cada",
    mode: "fixed",
    value: 0.1,
  },
  {
    id: "remendo-roupas",
    label: "Remendo para Roupas",
    ruleText: "1 pc (0,01 PO)",
    mode: "fixed",
    value: 0.01,
  },
  {
    id: "botas-sapatos",
    label: "Reparo de Botas / Sapatos",
    ruleText: "⅓ do custo original",
    mode: "fraction",
    value: 1 / 3,
  },
] as const;

export type AdeptSkillLevelId =
  | "proficiente"
  | "especialista"
  | "profissional"
  | "perito"
  | "mestre"
  | "inigualavel";

export interface AdeptSkillOption {
  id: AdeptSkillLevelId;
  label: string;
  d20Range: string;
  costMultiplier: number;
  maxDifficulty: AdeptDifficultyId;
  timeNote: string;
}

export type AdeptDifficultyId =
  | "rotineira"
  | "complexa"
  | "dificil"
  | "muito-dificil";

export interface AdeptDifficultyOption {
  id: AdeptDifficultyId;
  label: string;
  timeFormula: string;
  summary: string;
}

export const ADEPT_SKILL_OPTIONS: readonly AdeptSkillOption[] = [
  {
    id: "proficiente",
    label: "Proficiente",
    d20Range: "1–11",
    costMultiplier: 1,
    maxDifficulty: "rotineira",
    timeNote: "Apenas itens comuns (rotineiros).",
  },
  {
    id: "especialista",
    label: "Especialista",
    d20Range: "12–14",
    costMultiplier: 2,
    maxDifficulty: "complexa",
    timeNote: "2× o tempo e sobe 1 unidade (horas→dias→semanas→meses).",
  },
  {
    id: "profissional",
    label: "Profissional",
    d20Range: "15–16",
    costMultiplier: 5,
    maxDifficulty: "dificil",
    timeNote: "2× o tempo da Tabela 4.4.",
  },
  {
    id: "perito",
    label: "Perito",
    d20Range: "17–18",
    costMultiplier: 10,
    maxDifficulty: "muito-dificil",
    timeNote: "Tempo normal da Tabela 4.4.",
  },
  {
    id: "mestre",
    label: "Mestre",
    d20Range: "19",
    costMultiplier: 25,
    maxDifficulty: "muito-dificil",
    timeNote: "Tempo normal; alta excelência artesanal.",
  },
  {
    id: "inigualavel",
    label: "Inigualável",
    d20Range: "20",
    costMultiplier: 50,
    maxDifficulty: "muito-dificil",
    timeNote:
      "Não perde qualidade ao apressar; costuma exigir missão/componentes.",
  },
] as const;

export const ADEPT_DIFFICULTY_OPTIONS: readonly AdeptDifficultyOption[] = [
  {
    id: "rotineira",
    label: "Rotineira (Comum)",
    timeFormula: "2d4 unidades",
    summary:
      "Item comum listado no Livro do Jogador ou Mochila do Aventureiro.",
  },
  {
    id: "complexa",
    label: "Complexa (Personalizada)",
    timeFormula: "2d6 unidades",
    summary: "Personalização (ex.: redimensionar armadura ou reforçar arco).",
  },
  {
    id: "dificil",
    label: "Difícil (Especializada)",
    timeFormula: "2d4+4 unidades",
    summary: "Concede até +1 em uma estatística (CA, sobrecarga/EV ou dano).",
  },
  {
    id: "muito-dificil",
    label: "Muito Difícil (Quase Mágica)",
    timeFormula: "2d6+4 unidades",
    summary: "Concede até +1 em até três estatísticas (ataque, dano, CA, EV).",
  },
] as const;

export const ADEPT_TIME_UNITS = [
  { id: "arma-leve", label: "Arma Leve (exceto munição)", unit: "dias" },
  { id: "arma-pesada", label: "Arma Pesada", unit: "semanas" },
  { id: "municao", label: "Flechas / Virotes", unit: "horas" },
  { id: "armadura-leve", label: "Armadura Leve / Escudo", unit: "dias" },
  { id: "armadura-media", label: "Armadura Média", unit: "semanas" },
  { id: "armadura-pesada", label: "Armadura Pesada", unit: "meses" },
  {
    id: "couro-ferreiro",
    label: "Couro / Cerâmica / Vidraria / Ferreiro",
    unit: "dias",
  },
  { id: "alquimico", label: "Item Alquímico", unit: "dias ou semanas" },
  {
    id: "carpintaria-grande",
    label: "Carpintaria / Alvenaria Grande / Cerco",
    unit: "semanas ou meses",
  },
] as const;

export interface ForgeCalculationInput {
  upgradeId: ForgeUpgradeId;
  itemName: string;
  baseGold: number;
  baseEv: number;
  itemCategory: "weapon" | "armor" | "other";
  isExistingOwnedItem: boolean;
  /** Pratear: custo combinado do alquimista + armeiro (além das 100 pp = 10 PO) */
  silverServiceFeePo?: number;
  /** Obra-prima em arma: +1 ataque ou +1 dano */
  masterworkChoice?: MasterworkWeaponChoice;
  /** Afiar: número de segmentos de 30 cm da lâmina */
  bladeSegments30cm?: number;
  /** Reparo: tipo de reparo + quantidade (ex. fivelas) */
  repairKind?: RepairKindId;
  repairQuantity?: number;
  /** Adepto: nível, dificuldade, unidade de tempo, apressar */
  adeptSkill?: AdeptSkillLevelId;
  adeptDifficulty?: AdeptDifficultyId;
  adeptUnitLabel?: string;
  adeptRushed?: boolean;
  /** Materiais especiais: multiplicador sugerido de mercado (definido pelo GC) */
  specialMaterialMultiplier?: number;
}

export interface ForgeCalculationOutput {
  resultName: string;
  costPo: number;
  resultingGoldValue: number;
  resultingEv: number;
  classification?: ItemClassification;
  attackBonusDelta?: number;
  damageBonusNote?: string;
  acBonusDelta?: number;
  usesMax?: number;
  timeText: string;
  effectSummary: string;
  rulesCitation: string;
  specialistRequirement?: string;
  warnings: string[];
}

function roundPo(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Number(Math.max(0, value).toFixed(2));
}

export function calculateForgeUpgrade(
  input: ForgeCalculationInput,
): ForgeCalculationOutput {
  const cleanName = input.itemName.trim() || "Item";
  const baseGold = Math.max(0, Number(input.baseGold || 0));
  const baseEv = Math.max(0, Number(input.baseEv || 0));
  const warnings: string[] = [];

  switch (input.upgradeId) {
    case "pratear": {
      const silverCoinsPo = 10; // 100 pp = 10 PO
      const serviceFee = Math.max(0, Number(input.silverServiceFeePo ?? 50));
      const costPo = roundPo(silverCoinsPo + serviceFee);
      if (input.itemCategory !== "weapon") {
        warnings.push(
          "A regra oficial de prateamento (GGC p. 322) aplica-se especificamente a armas.",
        );
      }
      return {
        resultName: `${cleanName} (Prateada)`,
        costPo,
        resultingGoldValue: roundPo(baseGold + costPo),
        resultingEv: baseEv,
        classification: "prateada",
        timeText:
          input.itemCategory === "weapon"
            ? "2d6 dias (arma leve) a 2d6 semanas (arma pesada) — purificação e gravação"
            : "2d6 dias (purificação da prata e gravação)",
        effectSummary:
          "Prateada: causa dano dobrado contra licantropos e +4 de dano contra mortos-vivos (não conta como mágica; sujeita a desgaste da prata).",
        rulesCitation: "GGC Cap. 16 — Pratear uma Arma (p. 322–323)",
        specialistRequirement:
          "Exige contratar um Alquimista e um Armeiro experientes que já tenham realizado prateamento antes. Não pode ser feito por um ferreiro comum — revestir sem perícia gera uma arma desequilibrada e ineficaz.",
        warnings,
      };
    }

    case "obra-prima": {
      const fullValue = roundPo(baseGold * 10);
      const costPo = input.isExistingOwnedItem
        ? roundPo(Math.max(0, fullValue - baseGold))
        : fullValue;
      const isWeapon = input.itemCategory === "weapon";
      const isArmor = input.itemCategory === "armor";
      const choice = input.masterworkChoice ?? "attack";

      return {
        resultName: `${cleanName} (Obra-Prima)`,
        costPo,
        resultingGoldValue: fullValue,
        resultingEv: baseEv,
        classification: "expert",
        ...(isWeapon && choice === "attack" ? { attackBonusDelta: 1 } : {}),
        ...(isWeapon && choice === "damage"
          ? { damageBonusNote: "+1 dano (Obra-Prima)" }
          : {}),
        ...(isArmor ? { acBonusDelta: 1 } : {}),
        timeText: isWeapon
          ? "6 a 12 dias (arma leve) · 6 a 12 semanas (arma pesada) [2d4+4]"
          : isArmor
            ? "6 a 12 dias (leve/escudo) · 6 a 12 sem. (média) · 6 a 12 meses (pesada)"
            : "6 a 12 dias ou semanas [Tab. 4.4: 2d4+4]",
        effectSummary: isWeapon
          ? choice === "attack"
            ? "Obra-Prima: +1 nas jogadas de ataque (não mágico)."
            : "Obra-Prima: +1 nas jogadas de dano (não mágico)."
          : isArmor
            ? "Obra-Prima: +1 na Classe de Armadura (não mágico)."
            : "Obra-Prima: acabamento excepcional (10× valor base).",
        rulesCitation:
          "LJ — Armas e Armaduras Obra-Prima (p. 111) · GGC Cap. 9 (p. 206)",
        specialistRequirement:
          "Exige contratar um Mestre Ferreiro / Armeiro Perito (normalmente auxiliado por aprendizes e usando metais finamente temperados). Quase nunca está pronto para venda em lojas comuns.",
        warnings,
      };
    }

    case "obra-prima-superior": {
      const fullValue = roundPo(baseGold * 25);
      const costPo = input.isExistingOwnedItem
        ? roundPo(Math.max(0, fullValue - baseGold))
        : fullValue;
      const isWeapon = input.itemCategory === "weapon";
      const isArmor = input.itemCategory === "armor";

      return {
        resultName: `${cleanName} (Obra-Prima Superior)`,
        costPo,
        resultingGoldValue: fullValue,
        resultingEv: baseEv,
        classification: "greater expert",
        ...(isWeapon
          ? {
              attackBonusDelta: 1,
              damageBonusNote: "+1 dano (Obra-Prima Superior)",
            }
          : {}),
        ...(isArmor ? { acBonusDelta: 1 } : {}),
        timeText: isWeapon
          ? "6 a 16 dias (arma leve) · 6 a 16 semanas (arma pesada) [2d6+4]"
          : isArmor
            ? "6 a 16 dias (leve/escudo) · 6 a 16 sem. (média) · 6 a 16 meses (pesada)"
            : "6 a 16 semanas ou meses [Tab. 4.4: 2d6+4]",
        effectSummary: isWeapon
          ? "Obra-Prima Superior: +1 nas jogadas de ataque E +1 no dano (não mágico)."
          : isArmor
            ? "Obra-Prima Superior: +1 na CA e absorve 1 ponto de dano de um golpe (não mágico)."
            : "Obra-Prima Superior: acabamento lendário (25× valor base).",
        rulesCitation: "LJ — Armas e Armaduras Obra-Prima Superior (p. 111)",
        specialistRequirement:
          "Exige um Mestre Ferreiro de renome ou artesão Inigualável — não é qualquer ferreiro que domina essa técnica. Peças superiores são extremamente raras e costumam exigir busca ou missão dedicada.",
        warnings,
      };
    }

    case "adamantina": {
      const mult = Math.max(1, Number(input.specialMaterialMultiplier ?? 50));
      const fullValue = roundPo(baseGold * mult);
      const isWeapon = input.itemCategory === "weapon";
      const isArmor = input.itemCategory === "armor";

      return {
        resultName: `${cleanName} de Adamantina`,
        costPo: fullValue,
        resultingGoldValue: fullValue,
        resultingEv: baseEv,
        classification: "adamantina",
        ...(isWeapon
          ? { attackBonusDelta: 4, damageBonusNote: "+4 dano (Adamantina)" }
          : {}),
        ...(isArmor ? { acBonusDelta: 4 } : {}),
        timeText: isArmor
          ? "6 a 16 meses (armadura) · 6 a 16 semanas (escudo/elmo)"
          : "6 a 16 semanas (forja especial com minério meteórico/anão)",
        effectSummary: isWeapon
          ? "Adamantina: +4 natural em ataque e dano (não mágico) e +4 em JP contra destruição."
          : isArmor
            ? "Adamantina: +4 natural na CA (não mágico) e +4 em JP contra destruição."
            : "Adamantina: resistência extraordinária (+4 em JP contra destruição).",
        rulesCitation: "M&T — Materiais Especiais: Adamantina (p. 285)",
        specialistRequirement:
          "Exige um Mestre Ferreiro ou Forjador Anão altamente experiente com acesso a forja especial capaz de trabalhar minério meteórico ou de minas profundas (inviável para ferreiros comuns).",
        warnings: [
          "O preço da adamantina não é fixado no livro e fica a critério do GC (ajuste o multiplicador conforme a raridade da campanha).",
        ],
      };
    }

    case "mitral": {
      const mult = Math.max(1, Number(input.specialMaterialMultiplier ?? 75));
      const fullValue = roundPo(baseGold * mult);
      const isWeapon = input.itemCategory === "weapon";
      const isArmor = input.itemCategory === "armor";
      const halfEv = roundPo(baseEv / 2);

      return {
        resultName: `${cleanName} de Mitral`,
        costPo: fullValue,
        resultingGoldValue: fullValue,
        resultingEv: halfEv,
        classification: "mitral",
        ...(isWeapon
          ? { attackBonusDelta: 5, damageBonusNote: "+5 dano (Mitral)" }
          : {}),
        ...(isArmor ? { acBonusDelta: 5 } : {}),
        timeText: isArmor
          ? "6 a 16 meses (armadura) · 6 a 16 semanas (escudo/elmo)"
          : "6 a 16 semanas (forja especial élfica/anã)",
        effectSummary: isWeapon
          ? "Mitral: +5 natural em ataque e dano (não mágico), extremamente leve (½ EV), +5 em JP contra destruição e dispensa limite de nível 3× ao encantar."
          : isArmor
            ? "Mitral: +5 natural na CA (não mágico), extremamente leve (½ EV) e +5 em JP contra destruição."
            : "Mitral: duro como aço, ½ do peso e +5 em JP contra destruição.",
        rulesCitation: "M&T — Materiais Especiais: Mitral (p. 285)",
        specialistRequirement:
          "Exige um Mestre Ferreiro Anão ou Élfico (nível Mestre ou Inigualável). O mitral é um metal raríssimo cujos segredos de forja são conhecidos por pouquíssimos artesãos no mundo.",
        warnings: [
          "O preço do mitral fica a critério do GC (no GGC p. 318 uma única moeda de mitral vale ~100 PO para um ferreiro anão).",
        ],
      };
    }

    case "plumadeira": {
      const fullValue = roundPo(baseGold * 1.25);
      const halfEv = roundPo(baseEv / 2);
      if (input.itemCategory === "armor") {
        warnings.push(
          "Plumadeira só pode produzir objetos normalmente feitos de madeira (ex.: arcos, lanças, escudos de madeira, cajados — não armaduras de metal).",
        );
      }

      return {
        resultName: `${cleanName} de Plumadeira`,
        costPo: fullValue,
        resultingGoldValue: fullValue,
        resultingEv: halfEv,
        classification: "plumadeira",
        timeText: "2 a 12 dias (2d6 dias · artesanato em madeira rara)",
        effectSummary:
          "Plumadeira: madeira de lei mágica por natureza, tão dura quanto carvalho com metade do peso (½ EV).",
        rulesCitation: "M&T — Materiais Especiais: Plumadeira (p. 285)",
        specialistRequirement:
          "Exige um Mestre Carpinteiro ou Arqueiro Artesão experiente habituado a moldar madeiras mágicas raras.",
        warnings,
      };
    }

    case "afiar": {
      const segments = Math.max(
        1,
        Math.round(Number(input.bladeSegments30cm ?? 3)),
      );
      const costPo = roundPo(segments * 0.5); // 5 pp = 0.5 PO por 30cm
      return {
        resultName: `${cleanName} (Recém-Afiada)`,
        costPo,
        resultingGoldValue: baseGold,
        resultingEv: baseEv,
        damageBonusNote: "+1 dano nos primeiros 5 usos",
        usesMax: 5,
        timeText: "1 a 4 horas (armeiro ou pedra de amolar)",
        effectSummary:
          "Lâmina recém-afiada: com permissão do GC, ganha +1 de dano nos primeiros 5 usos.",
        rulesCitation:
          "GGC Cap. 3 — Tabela 3.12: Reparo de Equipamentos (p. 66)",
        warnings,
      };
    }

    case "reparo": {
      const kind =
        REPAIR_KIND_OPTIONS.find((r) => r.id === input.repairKind) ??
        REPAIR_KIND_OPTIONS[0];
      const qty = Math.max(1, Math.round(Number(input.repairQuantity ?? 1)));
      const costPo =
        kind.mode === "fraction"
          ? roundPo(baseGold * kind.value * qty)
          : roundPo(kind.value * qty);

      return {
        resultName: cleanName,
        costPo,
        resultingGoldValue: baseGold,
        resultingEv: baseEv,
        timeText:
          kind.mode === "fixed" && kind.value <= 1
            ? "1 a 4 horas"
            : "1 a 7 dias (conforme gravidade do dano)",
        effectSummary: `Reparo (${kind.label} — ${kind.ruleText}): item restaurado às condições normais de uso.`,
        rulesCitation:
          "GGC Cap. 3 — Tabela 3.12: Reparo de Equipamentos (p. 66)",
        warnings,
      };
    }

    case "adepto": {
      const skill =
        ADEPT_SKILL_OPTIONS.find((s) => s.id === input.adeptSkill) ??
        ADEPT_SKILL_OPTIONS[2];
      const diff =
        ADEPT_DIFFICULTY_OPTIONS.find((d) => d.id === input.adeptDifficulty) ??
        ADEPT_DIFFICULTY_OPTIONS[1];
      const rushed = Boolean(input.adeptRushed);
      const unitLabel = input.adeptUnitLabel || "dias";

      const diffOrder: AdeptDifficultyId[] = [
        "rotineira",
        "complexa",
        "dificil",
        "muito-dificil",
      ];
      if (diffOrder.indexOf(diff.id) > diffOrder.indexOf(skill.maxDifficulty)) {
        warnings.push(
          `Um artesão ${skill.label} não consegue produzir fabricações de dificuldade "${diff.label}" (máximo: ${skill.maxDifficulty}).`,
        );
      }

      const rawCost = baseGold * skill.costMultiplier;
      const costPo = roundPo(rushed ? rawCost * 2 : rawCost);
      if (rushed && skill.id !== "inigualavel") {
        warnings.push(
          "Trabalho apressado: prazo cai pela metade e o custo dobra (pago adiantado), mas a qualidade cai 1 grau de artesanato.",
        );
      }

      const classification: ItemClassification | undefined =
        diff.id === "dificil"
          ? "expert"
          : diff.id === "muito-dificil"
            ? "greater expert"
            : undefined;

      const adeptSpecialistReq =
        diff.id === "rotineira"
          ? undefined
          : diff.id === "complexa"
            ? "Exige contratar no mínimo um artesão Especialista (um Proficiente comum não consegue fazer itens fora do padrão)."
            : diff.id === "dificil"
              ? "Exige contratar no mínimo um artesão Profissional ou Perito — apenas grandes vilas ou cidades costumam ter especialistas desse nível."
              : "Exige contratar um artesão Perito, Mestre ou Inigualável — profissionais raríssimos que costumam exigir componentes obscuros ou missões pessoais.";

      return {
        resultName:
          diff.id === "rotineira" ? cleanName : `${cleanName} (${diff.label})`,
        costPo,
        resultingGoldValue: roundPo(rawCost),
        resultingEv: baseEv,
        classification,
        timeText: `${diff.timeFormula.replace("unidades", unitLabel)}${rushed ? " (½ tempo — apressado)" : ""} · ${skill.timeNote}`,
        effectSummary: `${diff.summary} Artesão ${skill.label} (×${skill.costMultiplier}).`,
        rulesCitation:
          "GGC Cap. 4 — Tabelas 4.3 e 4.4: Contratando Adeptos & Tempo de Fabricação (p. 79–80)",
        specialistRequirement: adeptSpecialistReq,
        warnings,
      };
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  2. POÇÕES & ÁGUA BENTA (GGC Cap. 16 Tab. 16.13, 16.14, p. 323-325 + M&T)  */
/* -------------------------------------------------------------------------- */

export interface OfficialPotionEntry {
  name: string;
  baseCostPo: number;
  castingTime: string;
  mainIngredient: string;
}

export const OFFICIAL_POTIONS_TABLE_16_13: readonly OfficialPotionEntry[] = [
  {
    name: "Abençoar (óleo)",
    baseCostPo: 300,
    castingTime: "Meio-dia",
    mainIngredient: "Mexido com um Símbolo Sagrado de Prata",
  },
  {
    name: "Acelerar",
    baseCostPo: 500,
    castingTime: "Noite Escura",
    mainIngredient: "Coração de Carcaju",
  },
  {
    name: "Auxílio",
    baseCostPo: 400,
    castingTime: "Meio-dia",
    mainIngredient: "Limalha de Prata",
  },
  {
    name: "Borrão",
    baseCostPo: 400,
    castingTime: "Meio-dia",
    mainIngredient: "Cauda de Onça-Pintada",
  },
  {
    name: "Clariaudiência / Clarividência",
    baseCostPo: 500,
    castingTime: "1º Dia do Ano",
    mainIngredient: "Olhos de Morcego Gigante",
  },
  {
    name: "Curar",
    baseCostPo: 800,
    castingTime: "Meses de Inverno",
    mainIngredient: "Orquídeas de Inverno",
  },
  {
    name: "Curar Ferimentos Críticos",
    baseCostPo: 700,
    castingTime: "Equinócio de Primavera",
    mainIngredient: "Folhas de Abrunheiro-Bravo",
  },
  {
    name: "Curar Ferimentos Leves",
    baseCostPo: 300,
    castingTime: "Nascer do Sol",
    mainIngredient: "Raiz de Ginseng",
  },
  {
    name: "Escudo Divino +2",
    baseCostPo: 300,
    castingTime: "Lua Cheia",
    mainIngredient: "Lascas de Opala",
  },
  {
    name: "Força do Gigante",
    baseCostPo: 700,
    castingTime: "Meses de Primavera",
    mainIngredient: "Cílios de Gigante",
  },
  {
    name: "Forma Gasosa",
    baseCostPo: 500,
    castingTime: "Noite Escura",
    mainIngredient: "Dedo do Pé de Vampiro",
  },
  {
    name: "Invisibilidade",
    baseCostPo: 400,
    castingTime: "Noite Escura",
    mainIngredient: "Cabelo de Pixie",
  },
  {
    name: "Juventude",
    baseCostPo: 12000,
    castingTime: "Solstício de Verão",
    mainIngredient: "Safira Estrela de Ouro",
  },
  {
    name: "Levitar",
    baseCostPo: 400,
    castingTime: "Meio-dia",
    mainIngredient: "Coração de Beija-Flor",
  },
  {
    name: "Línguas",
    baseCostPo: 500,
    castingTime: "Lua Cheia",
    mainIngredient: "Orelha de Mastim",
  },
  {
    name: "Não Detecção",
    baseCostPo: 500,
    castingTime: "Noite Escura",
    mainIngredient: "Pulmão de Coelho Branco",
  },
  {
    name: "Neutralizar Toxinas",
    baseCostPo: 600,
    castingTime: "Meio-dia",
    mainIngredient: "Casca de Carvalho Druida",
  },
  {
    name: "Passo da Aranha",
    baseCostPo: 300,
    castingTime: "Quarto de Lua",
    mainIngredient: "Teia de uma Aranha Grande",
  },
  {
    name: "Passo da Trilha Selvagem",
    baseCostPo: 300,
    castingTime: "Lua Cheia",
    mainIngredient: "Poeira da Cripta de um Druida",
  },
  {
    name: "Prender Entidade",
    baseCostPo: 1100,
    castingTime: "Equinócio de Outono",
    mainIngredient: "Diamante Azul",
  },
  {
    name: "Proteção contra Disposição",
    baseCostPo: 300,
    castingTime: "Meio-dia",
    mainIngredient: "Água Benta",
  },
  {
    name: "Remover Enfermidades",
    baseCostPo: 500,
    castingTime: "Meio-dia",
    mainIngredient: "Fígado de Rato Gigante",
  },
  {
    name: "Remover Maldição",
    baseCostPo: 500,
    castingTime: "Meio-dia",
    mainIngredient: "Poeira de Altar da Ordem",
  },
  {
    name: "Resistir ao Frio / Calor",
    baseCostPo: 300,
    castingTime: "Meio-dia",
    mainIngredient: "Hastes de Vara-de-Ouro",
  },
  {
    name: "Restauração",
    baseCostPo: 700,
    castingTime: "Meses de Primavera",
    mainIngredient: "Língua de Vampiro",
  },
  {
    name: "Restaurar Movimento",
    baseCostPo: 400,
    castingTime: "Meio-dia",
    mainIngredient: "Intestino de Enguia",
  },
  {
    name: "Restaurar Visão e Audição",
    baseCostPo: 500,
    castingTime: "Meio-dia",
    mainIngredient: "Água Benta do Templo",
  },
  {
    name: "Retardar Toxina",
    baseCostPo: 300,
    castingTime: "Meio-dia",
    mainIngredient: "Presas de Áspide",
  },
  {
    name: "Santuário",
    baseCostPo: 300,
    castingTime: "Meio-dia",
    mainIngredient: "Poeira dos Degraus de um Templo da Ordem",
  },
] as const;

export interface NewPotionCalculationResult {
  spellLevel: number;
  db: number;
  cl: number;
  cd: number;
  materialCostPo: number;
  labTierCostPo: number;
  labCumulativeCostPo: number;
  helperHourlyRatePo: number;
  helperTotalPo: number;
  hours: number;
  daysMt: number;
  totalCostPo: number;
  freshIngredientBonus: number;
}

export function calculateNewPotion(params: {
  spellLevel: number;
  hireHelper: boolean;
  helperLevel: number;
  includeLabCost: boolean;
  hasFreshIngredients: boolean;
}): NewPotionCalculationResult {
  const lvl = Math.max(0, Math.min(9, Math.round(params.spellLevel)));
  const db = 12;
  const cl = lvl === 0 ? 2 : lvl * 3;
  const cd = db + cl;
  const materialCostPo = lvl === 0 ? 200 : lvl * 200;
  const effectiveLvlForLab = Math.max(1, lvl);
  const labTierCostPo = effectiveLvlForLab * 1000;
  const labCumulativeCostPo =
    ((effectiveLvlForLab * (effectiveLvlForLab + 1)) / 2) * 1000;
  const hours = Math.max(1, lvl);
  const daysMt = Math.max(1, lvl);

  const helperLvl = Math.max(1, Math.round(params.helperLevel || 7));
  const rateMultiplier = lvl === 0 ? 20 : lvl * 20;
  const helperHourlyRatePo = helperLvl * rateMultiplier;
  const helperTotalPo = params.hireHelper ? helperHourlyRatePo * hours : 0;
  const labIncluded = params.includeLabCost ? labCumulativeCostPo : 0;

  return {
    spellLevel: lvl,
    db,
    cl,
    cd,
    materialCostPo,
    labTierCostPo,
    labCumulativeCostPo,
    helperHourlyRatePo,
    helperTotalPo,
    hours,
    daysMt,
    totalCostPo: roundPo(materialCostPo + helperTotalPo + labIncluded),
    freshIngredientBonus: params.hasFreshIngredients ? 1 : 0,
  };
}

export function calculateExistingPotion(params: {
  potion: OfficialPotionEntry;
  hasFreshIngredients: boolean;
  quantity: number;
}): { unitCostPo: number; totalCostPo: number; discountPo: number } {
  const qty = Math.max(1, Math.round(params.quantity || 1));
  const unitCostPo = params.hasFreshIngredients
    ? roundPo(params.potion.baseCostPo * 0.8)
    : params.potion.baseCostPo;
  const totalCostPo = roundPo(unitCostPo * qty);
  const discountPo = roundPo(params.potion.baseCostPo * qty - totalCostPo);
  return { unitCostPo, totalCostPo, discountPo };
}

/* -------------------------------------------------------------------------- */
/*  3. PERGAMINHOS DE FEITIÇOS (GGC Cap. 16 Tab. 16.12 p. 324 + M&T p. 283)   */
/* -------------------------------------------------------------------------- */

export interface ScrollLevelRow {
  level: number;
  materialCostPo: number;
  helperPerHourPo: number;
  hours: number;
}

export const SCROLL_TABLE_16_12: readonly ScrollLevelRow[] = [
  { level: 0, materialCostPo: 150, helperPerHourPo: 10, hours: 12 },
  { level: 1, materialCostPo: 150, helperPerHourPo: 12, hours: 12 },
  { level: 2, materialCostPo: 250, helperPerHourPo: 13, hours: 24 },
  { level: 3, materialCostPo: 350, helperPerHourPo: 14, hours: 36 },
  { level: 4, materialCostPo: 450, helperPerHourPo: 15, hours: 48 },
  { level: 5, materialCostPo: 550, helperPerHourPo: 16, hours: 60 },
  { level: 6, materialCostPo: 650, helperPerHourPo: 17, hours: 72 },
  { level: 7, materialCostPo: 750, helperPerHourPo: 18, hours: 84 },
  { level: 8, materialCostPo: 850, helperPerHourPo: 19, hours: 96 },
  { level: 9, materialCostPo: 950, helperPerHourPo: 20, hours: 108 },
] as const;

export function calculateScrollCreation(params: {
  spellLevels: number[];
  ruleSource: "ggc" | "mt";
  hireHelper: boolean;
}): {
  materialCostPo: number;
  helperCostPo: number;
  totalCostPo: number;
  workHours: number;
  restHoursBetweenWork: number;
  curingDaysMt: number;
} {
  const safeLevels =
    params.spellLevels.length > 0
      ? params.spellLevels.map((l) => Math.max(0, Math.min(9, Math.round(l))))
      : [1];

  let materialCostPo = 0;
  let helperCostPo = 0;
  let workHours = 0;
  let curingDaysMt = 0;

  for (const lvl of safeLevels) {
    const row = SCROLL_TABLE_16_12[lvl] ?? SCROLL_TABLE_16_12[1];
    if (params.ruleSource === "ggc") {
      materialCostPo += row.materialCostPo;
    } else {
      // M&T p. 283: 100 po por nível + 50 po de tinta por feitiço (nv 0 = 50 po material + 50 po tinta)
      materialCostPo += (lvl === 0 ? 50 : lvl * 100) + 50;
    }
    workHours += row.hours;
    if (params.hireHelper) {
      helperCostPo += row.helperPerHourPo * row.hours;
    }
    curingDaysMt += Math.max(1, lvl);
  }

  // A cada 12 horas de trabalho, descansa 12 horas
  const restHoursBetweenWork = workHours;

  return {
    materialCostPo: roundPo(materialCostPo),
    helperCostPo: roundPo(helperCostPo),
    totalCostPo: roundPo(materialCostPo + helperCostPo),
    workHours,
    restHoursBetweenWork,
    curingDaysMt,
  };
}

/* -------------------------------------------------------------------------- */
/*  4. ITENS MÁGICOS, VARINHAS, CAJADOS & RECARGA (M&T p. 283-285 + GGC 322)  */
/* -------------------------------------------------------------------------- */

export type MagicCreationMethod = "gold" | "xp";

export type MagicEffectKindId =
  | "bonus-magico"
  | "feitico-bonus"
  | "bonus-resistencia"
  | "bonus-jp-atributo"
  | "habilidade-menor"
  | "habilidade-maior"
  | "bonus-atributo"
  | "resistencia-magia"
  | "varinha-cajado"
  | "palavra-comando"
  | "ativado-por-uso";

export interface MagicEffectKindOption {
  id: MagicEffectKindId;
  label: string;
  formulaHint: string;
  usesBonusValue?: boolean;
  usesSpellAndCasterLevel?: boolean;
  usesMrPoints?: boolean;
}

export const MAGIC_EFFECT_OPTIONS: readonly MagicEffectKindOption[] = [
  {
    id: "bonus-magico",
    label: "Bônus Mágico (+1 a +5 — Arma / Armadura / Escudo)",
    formulaHint: "Bônus² × 1.000 PO",
    usesBonusValue: true,
  },
  {
    id: "varinha-cajado",
    label: "Varinha / Cajado / Cetro (com cargas)",
    formulaHint: "Nv. Feitiço × Nv. Conjurador × 250 PO",
    usesSpellAndCasterLevel: true,
  },
  {
    id: "palavra-comando",
    label: "Item Ativado por Palavra de Comando",
    formulaHint: "Nv. Feitiço × Nv. Conjurador × 750 PO",
    usesSpellAndCasterLevel: true,
  },
  {
    id: "ativado-por-uso",
    label: "Item Ativado por Uso Contínuo",
    formulaHint: "Nv. Feitiço × Nv. Conjurador × 1.000 PO",
    usesSpellAndCasterLevel: true,
  },
  {
    id: "feitico-bonus",
    label: "Feitiço Bônus",
    formulaHint: "Nv. Feitiço² × 1.000 PO",
    usesSpellAndCasterLevel: true,
  },
  {
    id: "bonus-resistencia",
    label: "Bônus de Resistência",
    formulaHint: "Bônus² × 1.000 PO",
    usesBonusValue: true,
  },
  {
    id: "bonus-jp-atributo",
    label: "Bônus de JP / Teste de Atributo",
    formulaHint: "Bônus² × 25 PO",
    usesBonusValue: true,
  },
  {
    id: "bonus-atributo",
    label: "Bônus de Atributo",
    formulaHint: "Bônus² × 1.000 PO",
    usesBonusValue: true,
  },
  {
    id: "habilidade-menor",
    label: "Habilidade Menor (efeito de 1º a 5º nível)",
    formulaHint: "Base 4.500 PO",
  },
  {
    id: "habilidade-maior",
    label: "Habilidade Maior (efeito de 6º nível ou superior)",
    formulaHint: "Base 8.500 PO",
  },
  {
    id: "resistencia-magia",
    label: "Resistência à Magia (RM)",
    formulaHint: "10.000 PO por ponto de RM",
    usesMrPoints: true,
  },
] as const;

export type XpDonorSource = "class-ability" | "racial" | "monster";

/** Tabela de PPE típica (Mago) usada como referência em M&T p. 284 */
export const CLASS_LEVEL_PPE_TABLE: Record<number, number> = {
  1: 0,
  2: 2601,
  3: 5201,
  4: 10401,
  5: 20801,
  6: 42501,
  7: 85001,
  8: 170001,
  9: 340001,
  10: 500001,
  11: 750001,
  12: 1000001,
};

export interface MagicItemCalculationInput {
  method: MagicCreationMethod;
  effectKind: MagicEffectKindId;
  casterType: "arcano" | "divino";
  bonusValue: number; // 1..5
  spellLevel: number; // 0..9
  casterLevel: number; // 1..24
  mrPoints: number; // 1..20
  chargesPerDayLimit: number; // 0 = sem limite
  doesNotOccupySlot: boolean;
  materialComponentPo: number;
  requiresMasterworkBase: boolean;
  baseItemGold: number;
  isMithrilBase: boolean;
  includeLabCost: boolean;
  // XP method fields
  xpSource: XpDonorSource;
  abilityLevelForXp: number;
  monsterHd: number;
  splitXpWithDonor: boolean;
  spellCountForXp: number;
}

export interface MagicItemCalculationOutput {
  baseMagicPricePo: number;
  masterworkAddOnPo: number;
  labCostPo: number;
  totalGoldCostPo: number;
  totalXpCost: number;
  xpPerPerson: number;
  minCasterLevelRequired: number;
  timeText: string;
  warnings: string[];
}

export function calculateMagicItemCreation(
  input: MagicItemCalculationInput,
): MagicItemCalculationOutput {
  const warnings: string[] = [];
  const bonus = Math.max(1, Math.min(5, Math.round(input.bonusValue || 1)));
  const spellLvlRaw = Math.max(
    0,
    Math.min(9, Math.round(input.spellLevel || 0)),
  );
  // M&T p. 285: nível 0 conta como metade de nível 1
  const effectiveSpellLvl = spellLvlRaw === 0 ? 0.5 : spellLvlRaw;
  const casterLvl = Math.max(
    1,
    Math.min(24, Math.round(input.casterLevel || 9)),
  );
  const mrPts = Math.max(1, Math.round(input.mrPoints || 1));

  const baseMinCaster = input.casterType === "divino" ? 12 : 9;
  const bonusMinCaster =
    input.effectKind === "bonus-magico" && !input.isMithrilBase ? bonus * 3 : 0;
  const minCasterLevelRequired = Math.max(baseMinCaster, bonusMinCaster);

  if (casterLvl < minCasterLevelRequired) {
    warnings.push(
      `Nível mínimo recomendado: ${minCasterLevelRequired}º (${input.casterType === "divino" ? "Clérigo/Druida Nv. 12+" : "Mago/Ilusionista Nv. 9+"}${bonusMinCaster > baseMinCaster ? ` e 3× o bônus +${bonus}` : ""}).`,
    );
  }

  let baseMagicPricePo = 0;
  switch (input.effectKind) {
    case "bonus-magico":
    case "bonus-resistencia":
    case "bonus-atributo":
      baseMagicPricePo = bonus * bonus * 1000;
      break;
    case "bonus-jp-atributo":
      baseMagicPricePo = bonus * bonus * 25;
      break;
    case "feitico-bonus":
      baseMagicPricePo = effectiveSpellLvl * effectiveSpellLvl * 1000;
      break;
    case "habilidade-menor":
      baseMagicPricePo = 4500;
      break;
    case "habilidade-maior":
      baseMagicPricePo = 8500;
      break;
    case "resistencia-magia":
      baseMagicPricePo = mrPts * 10000;
      break;
    case "varinha-cajado":
      baseMagicPricePo = effectiveSpellLvl * casterLvl * 250;
      break;
    case "palavra-comando":
      baseMagicPricePo = effectiveSpellLvl * casterLvl * 750;
      break;
    case "ativado-por-uso":
      baseMagicPricePo = effectiveSpellLvl * casterLvl * 1000;
      break;
  }

  // Ajustes da tabela M&T p. 285
  if (input.chargesPerDayLimit > 0) {
    baseMagicPricePo = baseMagicPricePo / (5 + input.chargesPerDayLimit);
  }
  if (input.doesNotOccupySlot) {
    baseMagicPricePo = baseMagicPricePo * 2;
  }
  baseMagicPricePo = roundPo(
    baseMagicPricePo + Math.max(0, Number(input.materialComponentPo || 0)),
  );

  const masterworkAddOnPo = input.requiresMasterworkBase
    ? roundPo(Math.max(0, Number(input.baseItemGold || 0)) * 10)
    : 0;

  const powerTier =
    input.effectKind === "bonus-magico"
      ? bonus
      : input.effectKind === "habilidade-maior"
        ? 6
        : Math.max(1, spellLvlRaw || bonus);

  const labCostPo = input.includeLabCost
    ? ((powerTier * (powerTier + 1)) / 2) * 1000
    : 0;

  // Método por XP (M&T p. 284)
  let totalXpCost = 0;
  if (input.method === "xp") {
    if (input.xpSource === "racial") {
      totalXpCost = 5000;
    } else if (input.xpSource === "monster") {
      totalXpCost = 5000 * Math.max(1, Math.round(input.monsterHd || 1));
    } else {
      const abLvl = Math.max(
        1,
        Math.min(12, Math.round(input.abilityLevelForXp || 1)),
      );
      const perSpellXp = CLASS_LEVEL_PPE_TABLE[abLvl] ?? 2601;
      const spellsCount = Math.max(1, Math.round(input.spellCountForXp || 1));
      totalXpCost = perSpellXp * spellsCount;
    }
  }

  const xpPerPerson = input.splitXpWithDonor
    ? Math.ceil(totalXpCost / 2)
    : totalXpCost;

  const totalGoldCostPo =
    input.method === "gold"
      ? roundPo(baseMagicPricePo + masterworkAddOnPo + labCostPo)
      : roundPo(
          masterworkAddOnPo +
            Math.max(0, Number(input.materialComponentPo || 0)),
        );

  const durationCount =
    1 +
    (input.method === "xp"
      ? Math.max(1, Math.round(input.abilityLevelForXp || 1))
      : powerTier);
  const timeText =
    input.method === "xp"
      ? `${durationCount} dias (8–12h/dia) + ritual final de 12h`
      : `${durationCount} semanas (8–12h/dia) + ritual final de 12h`;

  return {
    baseMagicPricePo,
    masterworkAddOnPo,
    labCostPo,
    totalGoldCostPo,
    totalXpCost,
    xpPerPerson,
    minCasterLevelRequired,
    timeText,
    warnings,
  };
}

/* -------------------------------------------------------------------------- */
/*  5. CRIAR NOVOS FEITIÇOS (GGC Cap. 16 Tab. 16.10 e 16.11, p. 323–324)      */
/* -------------------------------------------------------------------------- */

export type NewSpellMode = "existing-based" | "brand-new";

export interface SpellResearchRow {
  level: number;
  cl: number;
  minCostPo: number;
  weeks: number;
}

export const SPELL_RESEARCH_EXISTING_TABLE_16_10: readonly SpellResearchRow[] =
  [
    { level: 0, cl: 1, minCostPo: 200, weeks: 1 },
    { level: 1, cl: 2, minCostPo: 400, weeks: 2 },
    { level: 2, cl: 4, minCostPo: 800, weeks: 4 },
    { level: 3, cl: 6, minCostPo: 1600, weeks: 6 },
    { level: 4, cl: 8, minCostPo: 3200, weeks: 8 },
    { level: 5, cl: 10, minCostPo: 6400, weeks: 10 },
    { level: 6, cl: 12, minCostPo: 12800, weeks: 12 },
    { level: 7, cl: 14, minCostPo: 25600, weeks: 14 },
    { level: 8, cl: 16, minCostPo: 51200, weeks: 16 },
    { level: 9, cl: 18, minCostPo: 102400, weeks: 18 },
  ] as const;

export const SPELL_RESEARCH_NEW_TABLE_16_11: readonly SpellResearchRow[] = [
  { level: 0, cl: 2, minCostPo: 1000, weeks: 2 },
  { level: 1, cl: 3, minCostPo: 2000, weeks: 3 },
  { level: 2, cl: 6, minCostPo: 4000, weeks: 6 },
  { level: 3, cl: 9, minCostPo: 8000, weeks: 9 },
  { level: 4, cl: 12, minCostPo: 16000, weeks: 12 },
  { level: 5, cl: 15, minCostPo: 32000, weeks: 15 },
  { level: 6, cl: 18, minCostPo: 64000, weeks: 18 },
  { level: 7, cl: 21, minCostPo: 128000, weeks: 21 },
  { level: 8, cl: 24, minCostPo: 256000, weeks: 24 },
  { level: 9, cl: 27, minCostPo: 512000, weeks: 27 },
] as const;

export function calculateNewSpellResearch(params: {
  mode: NewSpellMode;
  spellLevel: number;
  goldMultiplier: 1 | 2 | 4;
  doubleTime: boolean;
}): {
  db: number;
  cl: number;
  cd: number;
  baseCostPo: number;
  totalCostPo: number;
  baseWeeks: number;
  totalWeeks: number;
  goldBonus: number;
  timeBonus: number;
  totalResearchBonus: number;
} {
  const lvl = Math.max(0, Math.min(9, Math.round(params.spellLevel)));
  const table =
    params.mode === "existing-based"
      ? SPELL_RESEARCH_EXISTING_TABLE_16_10
      : SPELL_RESEARCH_NEW_TABLE_16_11;
  const row = table[lvl] ?? table[1];
  const db = 12;
  const goldBonus =
    params.goldMultiplier === 4 ? 2 : params.goldMultiplier === 2 ? 1 : 0;
  const timeBonus = params.doubleTime ? 1 : 0;

  return {
    db,
    cl: row.cl,
    cd: db + row.cl,
    baseCostPo: row.minCostPo,
    totalCostPo: roundPo(row.minCostPo * params.goldMultiplier),
    baseWeeks: row.weeks,
    totalWeeks: params.doubleTime ? row.weeks * 2 : row.weeks,
    goldBonus,
    timeBonus,
    totalResearchBonus: goldBonus + timeBonus,
  };
}
