/**
 * Motor de regras oficiais de Contratados, Adeptos, Sábios, Capangas e Mercenários
 * Baseado integralmente no Capítulo 4 do Guia do Guardião do Castelo (GGC p. 71–96).
 */

export type HirelingsTabId =
  | "adeptos"
  | "capangas"
  | "mercenarios"
  | "contratados";

export type AdeptSubMode = "especialista" | "conjurador" | "sabio";

export type HirelingCategory = "adepto" | "sabio" | "capanga" | "mercenario";

// ---------------------------------------------------------------------------
// 1. TABELA 4.1: TIPOS DE ADEPTOS (GGC p. 71–77)
// ---------------------------------------------------------------------------

export type AdeptCategory =
  | "oficio"
  | "academico"
  | "campo"
  | "servico"
  | "marcial"
  | "submundo";

export interface AdeptProfession {
  id: string;
  name: string;
  category: AdeptCategory;
  /** Desafio Base para localizar o adepto (Tab. 4.1 + 4.2) */
  baseChallenge: 12 | 18;
  baseChallengeNote?: string;
  /** Custo diário em PO sem alimentação/alojamento (reduz pela metade se fornecidos) */
  dailyCostPo: number;
  costLabel: string;
  summary: string;
}

export const ADEPT_CATEGORY_LABELS: Record<AdeptCategory, string> = {
  oficio: "Ofício & Forja",
  academico: "Acadêmico & Místico",
  campo: "Viagem & Campo",
  servico: "Serviços & Comércio",
  marcial: "Marcial & Náutico",
  submundo: "Submundo & Intriga",
};

export const ADEPT_PROFESSIONS: AdeptProfession[] = [
  // Ofício & Forja
  {
    id: "alquimista",
    name: "Alquimista",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 2,
    costLabel: "2 po/dia",
    summary:
      "Produz poções, pós e compostos alquímicos não curativos; também auxilia na fabricação de elixires.",
  },
  {
    id: "armeiro",
    name: "Armeiro",
    category: "oficio",
    baseChallenge: 18,
    baseChallengeNote: "12 (comum) ou 18 (placas/obra-prima)",
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Forja, ajusta e repara armaduras de metal, cota de malha, placas e armas metálicas.",
  },
  {
    id: "ferreiro",
    name: "Ferreiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Trabalha ferro em ferraduras, pregos, ferramentas, correntes e reparos gerais de metal.",
  },
  {
    id: "arqueirista",
    name: "Arqueirista (Fletcher/Bowyer)",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Fabrica e repara arcos longos, curtos, aljavas, flechas, virotes e pontas especiais.",
  },
  {
    id: "baletrista",
    name: "Baletrista (Fabricante de Besta)",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 0.2,
    costLabel: "2 pp/dia",
    summary:
      "Constrói e faz manutenção de bestas leves, pesadas, mecanismos de engatilhamento e virotes.",
  },
  {
    id: "artifice-engenheiro",
    name: "Artífice / Engenheiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Especialista em máquinas de cerco, grades de portão, túneis, pontes e engenhos de castelo.",
  },
  {
    id: "apotecario",
    name: "Apotecário / Droguista",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Prepara pomadas medicinais, remédios fitoterápicos, antídotos e identifica venenos e drogas.",
  },
  {
    id: "herbalista",
    name: "Herbalista / Especiário",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Coleta e reconhece ervas curativas, venenosas, especiarias e ingredientes raros.",
  },
  {
    id: "carpinteiro",
    name: "Carpinteiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Constrói estruturas de madeira, portas, barcos, vigas, barricadas e móveis.",
  },
  {
    id: "pedreiro",
    name: "Pedreiro / Alvenaria",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Erge e repara muralhas, torres, arcos de pedra e identifica passagens ocultas em alvenaria.",
  },
  {
    id: "ourives",
    name: "Ourives",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Trabalha ouro e metais preciosos; ideal para joias finas e receptáculos para encantamento.",
  },
  {
    id: "prateiro",
    name: "Prateiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Especialista em prata: banha armas em prata, forja símbolos sagrados e objetos cerimoniais.",
  },
  {
    id: "joalheiro",
    name: "Joalheiro / Lapidador",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 2,
    costLabel: "2 po/dia",
    summary:
      "Avalia, corta e engasta gemas preciosas e joias; estima valores reais de tesouros.",
  },
  {
    id: "seleiro",
    name: "Seleiro / Curtidor",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Fabrica selas, arreios, armaduras de couro, alforjes e bainhas sob medida.",
  },
  {
    id: "alfaiate",
    name: "Alfaiate / Costureiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Confeciona vestes nobres, mantos de viagem, estandartes e reparos finos em tecidos.",
  },
  {
    id: "carroceiro",
    name: "Carroceiro / Fabricante de Rodas",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Constrói e conserta carroças, carruagens, eixos e rodas para expedições.",
  },
  {
    id: "estanheiro-serralheiro",
    name: "Estanheiro / Funileiro / Serralheiro",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 0.3,
    costLabel: "3 pp/dia",
    summary:
      "Fabrica e repara fechaduras, chaves, baús reforçados e utensílios metálicos.",
  },
  {
    id: "pergaminheiro",
    name: "Fabricante de Papel / Pergaminheiro",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Prepara velino e pergaminhos de alta qualidade necessários para escrita de magias.",
  },
  {
    id: "soprador-vidro",
    name: "Soprador de Vidro",
    category: "oficio",
    baseChallenge: 18,
    dailyCostPo: 0.4,
    costLabel: "4 pp/dia",
    summary:
      "Produz frascos alquímicos, ampolas de poção, lentes, lanternas e vitrais.",
  },
  {
    id: "cuteleiro",
    name: "Cuteleiro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Forja e afia adagas, punhais, ferramentas cirúrgicas e lâminas curtas de precisão.",
  },
  {
    id: "siderurgico",
    name: "Siderúrgico / Mestre do Ferro",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Refina minérios, funde aço especial e avalia ligas raras como mitril e adamantina.",
  },
  {
    id: "sapateiro",
    name: "Sapateiro / Remendão",
    category: "oficio",
    baseChallenge: 12,
    dailyCostPo: 0.3,
    costLabel: "3 pp/dia",
    summary:
      "Fabrica botas reforçadas para marcha longa, escalada e climas severos.",
  },

  // Acadêmico & Místico
  {
    id: "medico-cirurgiao",
    name: "Médico / Cirurgião",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Trata ferimentos graves, doenças, fraturas e acompanha expedições para cuidados prolongados.",
  },
  {
    id: "cartografo",
    name: "Cartógrafo / Mapeador",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Traça mapas regionais precisos, copia cartas náuticas e interpreta mapas antigos.",
  },
  {
    id: "arquivista",
    name: "Arquivista / Curador",
    category: "academico",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Pesquisa registros históricos, genealogias, tratados e documentos em grandes bibliotecas.",
  },
  {
    id: "escriba",
    name: "Escriba / Escrivão",
    category: "academico",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Redige cartas formais, contratos, diários de expedição e cópias caligráficas.",
  },
  {
    id: "advogado",
    name: "Advogado / Jurista",
    category: "academico",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Atua em tribunais, interpreta leis locais, redige contratos de terras e defende acusados.",
  },
  {
    id: "embaixador",
    name: "Embaixador / Diplomata",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 3,
    costLabel: "3 po/dia",
    summary:
      "Negoceia tratados, salvo-condutos, resgates e audiências junto à nobreza.",
  },
  {
    id: "adivinho",
    name: "Adivinho / Vidente / Oráculo",
    category: "academico",
    baseChallenge: 12,
    dailyCostPo: 2,
    costLabel: "2 po/dia",
    summary:
      "Consulta presságios, sortes ou meios místicos para interpretar eventos e perigos.",
  },
  {
    id: "iluminador",
    name: "Iluminador",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Decora grimórios, códices sagrados e pergaminhos com tintas raras e folha de ouro.",
  },
  {
    id: "veterinario",
    name: "Veterinário",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Cuida da saúde de cavalos de guerra, cães de caça, mulas de carga e bestas raras.",
  },
  {
    id: "sabio-ref",
    name: "Sábio (Consulta por Assunto)",
    category: "academico",
    baseChallenge: 18,
    dailyCostPo: 4,
    costLabel: "4 po/item (ver Tab. 4.6)",
    summary:
      "Erudito especializado; use o submodo Sábios para calcular perguntas complexas e tempo de pesquisa.",
  },

  // Viagem & Campo
  {
    id: "guia-interprete",
    name: "Guia / Intérprete / Dragomano",
    category: "campo",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Conhece trilhas locais, costumes regionais e traduz idiomas estrangeiros durante viagens.",
  },
  {
    id: "guia-caravana",
    name: "Guia de Caravana / Mestre de Viagem",
    category: "campo",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Organiza rotas comerciais, provisões, acampamentos e segurança de longas caravanas.",
  },
  {
    id: "explorador-local",
    name: "Explorador / Patrulheiro / Batedor",
    category: "campo",
    baseChallenge: 12,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Rastreia trilhas, identifica emboscadas e encontra água e abrigo em ermos.",
  },
  {
    id: "adestrador",
    name: "Adestrador / Treinador de Animais",
    category: "campo",
    baseChallenge: 12,
    dailyCostPo: 0.1,
    costLabel: "1 pp/dia",
    summary:
      "Treina cães, falcões, cavalos ou bestas durante semanas e avalia qualidade de montarias.",
  },
  {
    id: "tratador-estabulos",
    name: "Tratador de Estábulos / Cavalariço",
    category: "campo",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Alimenta, escova e vigia montarias, mulas e carroças em viagens ou bases.",
  },
  {
    id: "observador-clima",
    name: "Observador do Clima",
    category: "campo",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Prevê tempestades, mudanças de maré e janelas seguras para navegação ou travessia.",
  },

  // Serviços & Comércio
  {
    id: "servo-bracal",
    name: "Servo / Trabalhador Braçal / Carregador",
    category: "servico",
    baseChallenge: 12,
    dailyCostPo: 0.1,
    costLabel: "1 pp/dia",
    summary:
      "Carrega tochas, bagagens, monta acampamento e realiza trabalho físico geral (não combate).",
  },
  {
    id: "escudeiro",
    name: "Escudeiro / Valete",
    category: "servico",
    baseChallenge: 18,
    dailyCostPo: 0.1,
    costLabel: "1 pp/dia",
    summary:
      "Mantém armaduras, armas e montaria de um cavaleiro ou nobre em ordem impecável.",
  },
  {
    id: "arauto",
    name: "Arauto / Pregoeiro",
    category: "servico",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Anuncia proclamações, recrutamentos e notícias em praça pública (útil para achar capangas).",
  },
  {
    id: "avaliador",
    name: "Avaliador / Estimador",
    category: "servico",
    baseChallenge: 18,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Estima valor real de obras de arte, antiguidades, imóveis, gemas e objetos raros.",
  },
  {
    id: "mercador",
    name: "Mercador / Agente Comercial",
    category: "servico",
    baseChallenge: 12,
    baseChallengeNote: "12 (local) ou 18 (grande rota)",
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Intermedia compra e venda de grandes lotes de tesouro, mercadorias e suprimentos.",
  },
  {
    id: "provador-veneno",
    name: "Provador / Verificador de Veneno",
    category: "servico",
    baseChallenge: 12,
    dailyCostPo: 0.3,
    costLabel: "3 pp/dia",
    summary:
      "Testa alimentos e bebidas em banquetes perigosos ou cortes hostis.",
  },
  {
    id: "musico-artista",
    name: "Músico / Cantor / Acrobata",
    category: "servico",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Entretenimento em tavernas, cortes e festivais; excelente disfarce ou distração.",
  },
  {
    id: "padeiro-cozinheiro",
    name: "Padeiro / Cozinheiro de Expedição",
    category: "servico",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Prepara rações de viagem, pães e refeições quentes para grupos e companhias.",
  },

  // Marcial & Náutico
  {
    id: "marinheiro",
    name: "Marinheiro / Marujo",
    category: "marcial",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Opera velas, cordames e remos em embarcações fluviais ou oceânicas.",
  },
  {
    id: "contramestre",
    name: "Contramestre / Marinheiro de Convés",
    category: "marcial",
    baseChallenge: 18,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Coordena a tripulação de navios, manutenção do casco e disciplina no convés.",
  },
  {
    id: "timoneiro",
    name: "Timoneiro / Piloto",
    category: "marcial",
    baseChallenge: 18,
    dailyCostPo: 0.3,
    costLabel: "3 pp/dia",
    summary:
      "Conduz o leme em águas perigosas, recifes, rios rápidos e portos.",
  },
  {
    id: "soldado-diaria",
    name: "Soldado / Miliciano (Diária)",
    category: "marcial",
    baseChallenge: 12,
    baseChallengeNote: "12 (milícia) ou 18 (infantaria pesada)",
    dailyCostPo: 0.3,
    costLabel: "3 pp/dia",
    summary:
      "Guarda temporário para escolta curta; para contratos mensais em tropa, veja Mercenários.",
  },

  // Submundo & Intriga
  {
    id: "informante-espiao",
    name: "Informante / Espião",
    category: "submundo",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Coleta rumores, vigia alvos discretamente e descobre segredos políticos ou criminosos.",
  },
  {
    id: "falsificador",
    name: "Falsificador",
    category: "submundo",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Cria selos, salvos-condutos, cartas de crédito e documentos falsificados.",
  },
  {
    id: "sabotador",
    name: "Sabotador",
    category: "submundo",
    baseChallenge: 18,
    dailyCostPo: 1,
    costLabel: "1 po/dia",
    summary:
      "Inutiliza máquinas de cerco, carroças, suprimentos ou travas antes de um assalto.",
  },
  {
    id: "charlatao",
    name: "Charlatão",
    category: "submundo",
    baseChallenge: 12,
    dailyCostPo: 0.5,
    costLabel: "5 pp/dia",
    summary:
      "Aplica golpes de confiança, cria distrações elaboradas e se passa por figuras de autoridade.",
  },
];

// ---------------------------------------------------------------------------
// 2. TABELA 4.2: LOCALIZANDO ADEPTOS (GGC p. 78)
// ---------------------------------------------------------------------------

export interface CommunitySizeOption {
  id: string;
  label: string;
  population: string;
  cl: number;
  automatic: boolean;
}

export const COMMUNITY_SIZES_TABLE_4_2: CommunitySizeOption[] = [
  {
    id: "povoado",
    label: "Povoado",
    population: "~50 hab.",
    cl: 8,
    automatic: false,
  },
  {
    id: "aldeia",
    label: "Aldeia",
    population: "~250 hab.",
    cl: 4,
    automatic: false,
  },
  {
    id: "vila",
    label: "Vila",
    population: "~1.000 hab.",
    cl: 2,
    automatic: false,
  },
  {
    id: "municipio",
    label: "Município",
    population: "~1.900 hab.",
    cl: -6,
    automatic: false,
  },
  {
    id: "cidade",
    label: "Cidade",
    population: "~11.000 hab.",
    cl: -10,
    automatic: false,
  },
  {
    id: "metropole",
    label: "Metrópole",
    population: "20.000+ hab.",
    cl: 0,
    automatic: true,
  },
];

// ---------------------------------------------------------------------------
// 3. TABELA 4.3: CONTRATANDO ADEPTOS — NÍVEL DE HABILIDADE (GGC p. 79)
// ---------------------------------------------------------------------------

export type AdeptSkillId =
  | "proficiente"
  | "especialista"
  | "profissional"
  | "perito"
  | "mestre"
  | "inigualavel";

export interface AdeptSkillLevel {
  id: AdeptSkillId;
  label: string;
  d20Range: string;
  minD20: number;
  maxD20: number;
  costMultiplier: number;
  multiplierLabel: string;
  craftNote: string;
}

export const ADEPT_SKILL_LEVELS_TABLE_4_3: AdeptSkillLevel[] = [
  {
    id: "proficiente",
    label: "Proficiente",
    d20Range: "1–11",
    minD20: 1,
    maxD20: 11,
    costMultiplier: 1,
    multiplierLabel: "×1 (padrão)",
    craftNote: "Serviços e itens padrão do cotidiano. Não faz itens especiais.",
  },
  {
    id: "especialista",
    label: "Especialista",
    d20Range: "12–14",
    minD20: 12,
    maxD20: 14,
    costMultiplier: 2,
    multiplierLabel: "×2",
    craftNote:
      "Faz pedidos fora do padrão (não difíceis/muito difíceis); prazo elevado em 1 escala.",
  },
  {
    id: "profissional",
    label: "Profissional",
    d20Range: "15–16",
    minD20: 15,
    maxD20: 16,
    costMultiplier: 5,
    multiplierLabel: "×5",
    craftNote:
      "Faz itens fora do padrão e difíceis (não muito difíceis); tempo dobrado (2 rolagens).",
  },
  {
    id: "perito",
    label: "Perito",
    d20Range: "17–18",
    minD20: 17,
    maxD20: 18,
    costMultiplier: 10,
    multiplierLabel: "×10",
    craftNote:
      "Produz itens especializados (ex.: obra-prima) no tempo padrão da Tab. 4.4.",
  },
  {
    id: "mestre",
    label: "Mestre",
    d20Range: "19",
    minD20: 19,
    maxD20: 19,
    costMultiplier: 25,
    multiplierLabel: "×25",
    craftNote:
      "Mais rápido que o normal; itens sempre especializados e próprios para encantamento.",
  },
  {
    id: "inigualavel",
    label: "Inigualável",
    d20Range: "20",
    minD20: 20,
    maxD20: 20,
    costMultiplier: 50,
    multiplierLabel: "×50+",
    craftNote:
      "Qualidade lendária em tempo reduzido; costuma exigir materiais exóticos ou missão pessoal.",
  },
];

export function rollAdeptSkillLevel(d20?: number): {
  d20: number;
  skill: AdeptSkillLevel;
} {
  const roll = d20 ?? Math.floor(Math.random() * 20) + 1;
  const skill =
    ADEPT_SKILL_LEVELS_TABLE_4_3.find(
      (s) => roll >= s.minD20 && roll <= s.maxD20,
    ) ?? ADEPT_SKILL_LEVELS_TABLE_4_3[0];
  return { d20: roll, skill };
}

export interface AdeptHireCalculation {
  dailyBasePo: number;
  effectiveDailyPo: number;
  totalCostPo: number;
  days: number;
  locateCd: number | null;
  locateAutomatic: boolean;
  locateFormula: string;
}

export function calculateAdeptHire(params: {
  profession: AdeptProfession;
  skillLevel: AdeptSkillLevel;
  community: CommunitySizeOption;
  days: number;
  provideFoodAndLodging: boolean;
}): AdeptHireCalculation {
  const days = Math.max(1, Math.round(params.days || 1));
  const foodFactor = params.provideFoodAndLodging ? 0.5 : 1;
  const dailyBasePo = params.profession.dailyCostPo;
  const effectiveDailyPo = Number(
    (dailyBasePo * params.skillLevel.costMultiplier * foodFactor).toFixed(2),
  );
  const totalCostPo = Number((effectiveDailyPo * days).toFixed(2));

  if (params.community.automatic) {
    return {
      dailyBasePo,
      effectiveDailyPo,
      totalCostPo,
      days,
      locateCd: null,
      locateAutomatic: true,
      locateFormula: `${params.community.label}: localização automática`,
    };
  }

  const locateCd = params.profession.baseChallenge + params.community.cl;
  const clSign =
    params.community.cl >= 0
      ? `+ ${params.community.cl}`
      : `- ${Math.abs(params.community.cl)}`;
  return {
    dailyBasePo,
    effectiveDailyPo,
    totalCostPo,
    days,
    locateCd,
    locateAutomatic: false,
    locateFormula: `DB ${params.profession.baseChallenge} ${clSign} = CD ${locateCd} (1d20)`,
  };
}

// ---------------------------------------------------------------------------
// 4. TABELA 4.5: SERVIÇOS MÁGICOS — FEITIÇO ÚNICO (GGC p. 80–81)
// ---------------------------------------------------------------------------

export type SpellServiceTradition = "divino" | "arcano";
export type DivineDispositionRelation =
  | "mesma"
  | "neutra"
  | "marginal"
  | "oposta";

export const SPELL_SERVICE_BASE_PO_TABLE_4_5: Record<
  SpellServiceTradition,
  Record<number, number>
> = {
  divino: {
    1: 50,
    2: 100,
    3: 200,
    4: 300,
    5: 400,
    6: 500,
    7: 600,
    8: 700,
    9: 800,
  },
  arcano: {
    1: 100,
    2: 200,
    3: 300,
    4: 400,
    5: 500,
    6: 600,
    7: 700,
    8: 800,
    9: 900,
  },
};

export interface SpellServiceCalculation {
  refused: boolean;
  refusalReason?: string;
  basePricePerLevelPo: number;
  minCasterLevel: number;
  effectiveCasterLevel: number;
  castingSubtotalPo: number;
  componentsWithMarkupPo: number;
  totalCostPo: number;
  formulaSummary: string;
}

export function calculateSpellService(params: {
  tradition: SpellServiceTradition;
  spellLevel: number;
  casterLevel: number;
  componentsCostPo: number;
  riskyToCaster: boolean;
  divineRelation: DivineDispositionRelation;
}): SpellServiceCalculation {
  const spellLevel = Math.max(1, Math.min(9, Math.round(params.spellLevel)));
  const minCasterLevel = Math.max(1, spellLevel * 2 - 1);
  const effectiveCasterLevel = Math.max(
    minCasterLevel,
    Math.round(params.casterLevel || minCasterLevel),
  );
  const basePricePerLevelPo =
    SPELL_SERVICE_BASE_PO_TABLE_4_5[params.tradition][spellLevel];

  if (params.tradition === "divino" && params.divineRelation === "oposta") {
    return {
      refused: true,
      refusalReason:
        "Um sacerdote recusa lançar feitiços para quem possui disposição oposta ou contrária aos preceitos de sua divindade (GGC p. 80).",
      basePricePerLevelPo,
      minCasterLevel,
      effectiveCasterLevel,
      castingSubtotalPo: 0,
      componentsWithMarkupPo: 0,
      totalCostPo: 0,
      formulaSummary:
        "Serviço recusado por incompatibilidade de disposição/credo",
    };
  }

  let dispositionFactor = 1;
  let dispositionTag = "";
  if (params.tradition === "divino") {
    if (params.divineRelation === "mesma") {
      dispositionFactor = 0.75;
      dispositionTag = " × 0,75 (mesmo credo)";
    } else if (params.divineRelation === "marginal") {
      dispositionFactor = 1.25;
      dispositionTag = " × 1,25 (credo marginal)";
    }
  }

  const rawCasting = basePricePerLevelPo * effectiveCasterLevel;
  const castingSubtotalPo = Number((rawCasting * dispositionFactor).toFixed(2));
  const safeComponents = Math.max(0, Number(params.componentsCostPo || 0));
  const componentsWithMarkupPo = Number((safeComponents * 1.1).toFixed(2));
  const riskMultiplier = params.riskyToCaster ? 4 : 1;
  const totalCostPo = Number(
    ((castingSubtotalPo + componentsWithMarkupPo) * riskMultiplier).toFixed(2),
  );

  const parts = [
    `(${basePricePerLevelPo} po × Nv. ${effectiveCasterLevel}${dispositionTag})`,
  ];
  if (safeComponents > 0) {
    parts.push(`+ ${componentsWithMarkupPo} po (comp. +10%)`);
  }
  if (params.riskyToCaster) {
    parts.push("× 4 (risco ao conjurador)");
  }

  return {
    refused: false,
    basePricePerLevelPo,
    minCasterLevel,
    effectiveCasterLevel,
    castingSubtotalPo,
    componentsWithMarkupPo,
    totalCostPo,
    formulaSummary: parts.join(" "),
  };
}

// ---------------------------------------------------------------------------
// 5. TABELA 4.6: CUSTO DE CONTRATAÇÃO DE UM SÁBIO (GGC p. 81)
// ---------------------------------------------------------------------------

export type SageQuestionTypeId =
  | "basica"
  | "simples"
  | "composto"
  | "complexo"
  | "religioso_magico";

export interface SageQuestionType {
  id: SageQuestionTypeId;
  label: string;
  timeLabel: string;
  minDays: number;
  maxDays: number;
  baseCostPo: number;
  extraCostLabel: string;
  extraMinPo: number;
  extraMaxPo: number;
  description: string;
}

export const SAGE_QUESTIONS_TABLE_4_6: SageQuestionType[] = [
  {
    id: "basica",
    label: "Básica",
    timeLabel: "1 dia",
    minDays: 1,
    maxDays: 1,
    baseCostPo: 4,
    extraCostLabel: "Nenhum",
    extraMinPo: 0,
    extraMaxPo: 0,
    description:
      "Fatos históricos conhecidos, heráldica comum, geografia básica ou identificação simples.",
  },
  {
    id: "simples",
    label: "Simples",
    timeLabel: "1–2 dias (1d2)",
    minDays: 1,
    maxDays: 2,
    baseCostPo: 10,
    extraCostLabel: "Nenhum",
    extraMinPo: 0,
    extraMaxPo: 0,
    description:
      "Traduções curtas, lendas regionais ou propriedades de criaturas comuns.",
  },
  {
    id: "composto",
    label: "Composta",
    timeLabel: "2–7 dias (1d6+1)",
    minDays: 2,
    maxDays: 7,
    baseCostPo: 20,
    extraCostLabel: "Nenhum",
    extraMinPo: 0,
    extraMaxPo: 0,
    description:
      "Pesquisa cruzada em múltiplos volumes, linhagens antigas ou ruínas esquecidas.",
  },
  {
    id: "complexo",
    label: "Complexa",
    timeLabel: "7–14 dias (1d8+6)",
    minDays: 7,
    maxDays: 14,
    baseCostPo: 40,
    extraCostLabel: "+1 a 100 po",
    extraMinPo: 1,
    extraMaxPo: 100,
    description:
      "Segredos arcanos raros, línguas mortas ou investigação que exige correspondência e livros raros.",
  },
  {
    id: "religioso_magico",
    label: "Religiosa / Mística / Mágica",
    timeLabel: "2–4 semanas (1d3+1 sem.)",
    minDays: 14,
    maxDays: 28,
    baseCostPo: 50,
    extraCostLabel: "+100 a 400 po",
    extraMinPo: 100,
    extraMaxPo: 400,
    description:
      "Profecias, artefatos, planos exteriores, nomes verdadeiros ou rituais antigos.",
  },
];

export interface SageServiceCalculation {
  baseCostPo: number;
  extraCostPo: number;
  totalPerQuestionPo: number;
  totalCostPo: number;
  questionsCount: number;
  timeLabel: string;
}

export function calculateSageService(params: {
  questionType: SageQuestionType;
  questionsCount: number;
  customExtraCostPo?: number;
}): SageServiceCalculation {
  const questionsCount = Math.max(1, Math.round(params.questionsCount || 1));
  const defaultExtra =
    params.questionType.extraMaxPo > 0
      ? Math.round(
          (params.questionType.extraMinPo + params.questionType.extraMaxPo) / 2,
        )
      : 0;
  const extraCostPo =
    params.customExtraCostPo !== undefined
      ? Math.max(0, Number(params.customExtraCostPo))
      : defaultExtra;
  const totalPerQuestionPo = params.questionType.baseCostPo + extraCostPo;
  return {
    baseCostPo: params.questionType.baseCostPo,
    extraCostPo,
    totalPerQuestionPo,
    totalCostPo: Number((totalPerQuestionPo * questionsCount).toFixed(2)),
    questionsCount,
    timeLabel:
      questionsCount === 1
        ? params.questionType.timeLabel
        : `${questionsCount}× (${params.questionType.timeLabel} cada)`,
  };
}

// ---------------------------------------------------------------------------
// 6. CAPANGAS (SEGUIDORES) — TABELAS 4.8 A 4.18 (GGC p. 82–89)
// ---------------------------------------------------------------------------

export type HenchmanPayGroup = 1 | 2 | 3;

export interface HenchmanClassOption {
  id: string;
  name: string;
  d20Range: string;
  minD20: number;
  maxD20: number;
  payGroup: HenchmanPayGroup;
  hitDie: number;
  defaultAc: number;
  primarySummary: string;
}

export const HENCHMAN_CLASSES_TABLE_4_8: HenchmanClassOption[] = [
  {
    id: "combatente",
    name: "Combatente",
    d20Range: "1–3",
    minD20: 1,
    maxD20: 3,
    payGroup: 1,
    hitDie: 10,
    defaultAc: 15,
    primarySummary: "Força",
  },
  {
    id: "explorador",
    name: "Explorador",
    d20Range: "4–5",
    minD20: 4,
    maxD20: 5,
    payGroup: 1,
    hitDie: 10,
    defaultAc: 14,
    primarySummary: "Força / Destreza",
  },
  {
    id: "trapaceiro",
    name: "Trapaceiro",
    d20Range: "6–7",
    minD20: 6,
    maxD20: 7,
    payGroup: 1,
    hitDie: 6,
    defaultAc: 13,
    primarySummary: "Destreza",
  },
  {
    id: "assassino",
    name: "Assassino",
    d20Range: "8",
    minD20: 8,
    maxD20: 8,
    payGroup: 3,
    hitDie: 6,
    defaultAc: 13,
    primarySummary: "Destreza",
  },
  {
    id: "barbaro",
    name: "Bárbaro",
    d20Range: "9",
    minD20: 9,
    maxD20: 9,
    payGroup: 1,
    hitDie: 12,
    defaultAc: 13,
    primarySummary: "Constituição / Força",
  },
  {
    id: "mago",
    name: "Mago",
    d20Range: "10–12",
    minD20: 10,
    maxD20: 12,
    payGroup: 2,
    hitDie: 4,
    defaultAc: 10,
    primarySummary: "Inteligência",
  },
  {
    id: "ilusionista",
    name: "Ilusionista",
    d20Range: "13",
    minD20: 13,
    maxD20: 13,
    payGroup: 2,
    hitDie: 4,
    defaultAc: 10,
    primarySummary: "Inteligência",
  },
  {
    id: "clerigo",
    name: "Clérigo",
    d20Range: "14–16",
    minD20: 14,
    maxD20: 16,
    payGroup: 2,
    hitDie: 8,
    defaultAc: 15,
    primarySummary: "Sabedoria",
  },
  {
    id: "druida",
    name: "Druida",
    d20Range: "17",
    minD20: 17,
    maxD20: 17,
    payGroup: 3,
    hitDie: 8,
    defaultAc: 13,
    primarySummary: "Sabedoria",
  },
  {
    id: "cavaleiro",
    name: "Cavaleiro",
    d20Range: "18",
    minD20: 18,
    maxD20: 18,
    payGroup: 2,
    hitDie: 10,
    defaultAc: 16,
    primarySummary: "Carisma / Força",
  },
  {
    id: "paladino",
    name: "Paladino",
    d20Range: "19",
    minD20: 19,
    maxD20: 19,
    payGroup: 2,
    hitDie: 10,
    defaultAc: 16,
    primarySummary: "Carisma / Força",
  },
  {
    id: "bardo",
    name: "Bardo",
    d20Range: "20",
    minD20: 20,
    maxD20: 20,
    payGroup: 1,
    hitDie: 10,
    defaultAc: 13,
    primarySummary: "Carisma",
  },
];

export const HENCHMAN_PAY_TABLE_4_10: Record<
  HenchmanPayGroup,
  { initialPerLevelPo: number; monthlyPerLevelPo: number; label: string }
> = {
  1: {
    initialPerLevelPo: 50,
    monthlyPerLevelPo: 10,
    label: "50 po × nv. inicial · 10 po × nv./mês",
  },
  2: {
    initialPerLevelPo: 100,
    monthlyPerLevelPo: 15,
    label: "100 po × nv. inicial · 15 po × nv./mês",
  },
  3: {
    initialPerLevelPo: 125,
    monthlyPerLevelPo: 12.5,
    label: "125 po × nv. inicial · 12,5 po × nv./mês",
  },
};

export function rollHenchmanClass(d20?: number): {
  d20: number;
  henchmanClass: HenchmanClassOption;
} {
  const roll = d20 ?? Math.floor(Math.random() * 20) + 1;
  const henchmanClass =
    HENCHMAN_CLASSES_TABLE_4_8.find(
      (c) => roll >= c.minD20 && roll <= c.maxD20,
    ) ?? HENCHMAN_CLASSES_TABLE_4_8[0];
  return { d20: roll, henchmanClass };
}

// Tabela 4.9: Métodos de Busca de Capangas
export interface HenchmanSearchMethod {
  id: string;
  label: string;
  baseCl: number;
  costLabel: string;
  costPoEstimate: number;
  timeLabel: string;
  description: string;
}

export const HENCHMAN_SEARCH_METHODS_TABLE_4_9: HenchmanSearchMethod[] = [
  {
    id: "boca-a-boca",
    label: "Boca a Boca (Tavernas/Mercados)",
    baseCl: 8,
    costLabel: "Variável (GC)",
    costPoEstimate: 2,
    timeLabel: "1–3 dias",
    description:
      "Conversar em tavernas, pousadas e praças; baixo custo, mas maior dificuldade.",
  },
  {
    id: "aviso",
    label: "Aviso / Postagem Pública",
    baseCl: 5,
    costLabel: "10 po/semana",
    costPoEstimate: 10,
    timeLabel: "1 semana",
    description: "Cartazes em murais de guildas, templos e portões da cidade.",
  },
  {
    id: "pregoeiro",
    label: "Pregoeiro / Arauto",
    baseCl: 3,
    costLabel: "1 po/dia",
    costPoEstimate: 3,
    timeLabel: "3 dias (média)",
    description: "Arauto proclama o recrutamento em praça pública diariamente.",
  },
  {
    id: "agente",
    label: "Agente / Intermediário",
    baseCl: 2,
    costLabel: "5 po/dia",
    costPoEstimate: 15,
    timeLabel: "3 dias (média)",
    description:
      "Recrutador profissional busca candidatos adequados e filtra interessados.",
  },
  {
    id: "guilda",
    label: "Guilda / Ordem / Templo",
    baseCl: 3,
    costLabel: "Doação / Taxa (GC)",
    costPoEstimate: 10,
    timeLabel: "2–5 dias",
    description:
      "Indicação direta por guilda de classe, ordem militar ou templo aliado.",
  },
  {
    id: "rede",
    label: "Rede de Contatos",
    baseCl: 4,
    costLabel: "Favores / GC",
    costPoEstimate: 0,
    timeLabel: "1–4 dias",
    description:
      "Contatos pessoais do grupo (ND varia de 1 a 10 + nível conforme alcance da rede).",
  },
];

export function calculateHenchmanSearch(params: {
  selectedMethodIds: string[];
  targetLevel: number;
}): {
  lowestBaseCl: number;
  totalCl: number;
  extraMethodsBonus: number;
  estimatedCostPo: number;
  methodsUsed: HenchmanSearchMethod[];
} {
  const methodsUsed = HENCHMAN_SEARCH_METHODS_TABLE_4_9.filter((m) =>
    params.selectedMethodIds.includes(m.id),
  );
  const safeMethods =
    methodsUsed.length > 0
      ? methodsUsed
      : [HENCHMAN_SEARCH_METHODS_TABLE_4_9[0]];
  const lowestBaseCl = Math.min(...safeMethods.map((m) => m.baseCl));
  const extraMethodsBonus = Math.max(0, safeMethods.length - 1) * 2;
  const level = Math.max(1, Math.round(params.targetLevel || 1));
  const estimatedCostPo = safeMethods.reduce(
    (sum, m) => sum + m.costPoEstimate,
    0,
  );

  return {
    lowestBaseCl,
    totalCl: lowestBaseCl + level,
    extraMethodsBonus,
    estimatedCostPo,
    methodsUsed: safeMethods,
  };
}

// Tabelas 4.11 a 4.16: Termos de Contratação & Lealdade do Capanga
export interface ModifierOption {
  id: string;
  label: string;
  cl: number;
  costMultiplier?: number;
}

export const HENCHMAN_INITIAL_FEE_TABLE_4_11: ModifierOption[] = [
  { id: "menos-metade", label: "Padrão − ½ (50%)", cl: 2, costMultiplier: 0.5 },
  {
    id: "menos-quarto",
    label: "Padrão − ¼ (75%)",
    cl: 1,
    costMultiplier: 0.75,
  },
  { id: "padrao", label: "Padrão (100%)", cl: 0, costMultiplier: 1 },
  {
    id: "mais-quarto",
    label: "Padrão + ¼ (125%)",
    cl: -1,
    costMultiplier: 1.25,
  },
  {
    id: "mais-metade",
    label: "Padrão + ½ (150%)",
    cl: -2,
    costMultiplier: 1.5,
  },
];

export const HENCHMAN_SUPPLIES_TABLE_4_12: ModifierOption[] = [
  { id: "nenhum", label: "Nenhum suprimento fornecido", cl: 5 },
  {
    id: "minimo",
    label: "Mínimo, sem equipamento de classe",
    cl: 3,
  },
  {
    id: "basico",
    label: "Equipamento básico e algumas armas",
    cl: 1,
  },
  {
    id: "padrao",
    label: "Equipamento padrão, armas e viagem (padrão)",
    cl: 0,
  },
  {
    id: "completo",
    label: "Armas, viagem, gerais e itens de classe",
    cl: -1,
  },
  {
    id: "magico",
    label: "Equipamento completo + item(ns) mágico(s)",
    cl: -3,
  },
];

export const HENCHMAN_TREASURE_TABLE_4_13: ModifierOption[] = [
  { id: "metade-padrao", label: "Metade do padrão (1/20)", cl: 5 },
  { id: "oque-matar", label: "Mantenha apenas o que matar", cl: 2 },
  { id: "padrao", label: "Padrão (1/10 por PJ, sem bônus)", cl: 0 },
  {
    id: "bonus-ouro",
    label: "Bônus em ouro extra, gemas e itens especiais",
    cl: -1,
  },
  {
    id: "bonus-magicos-menores",
    label: "Bônus em ouro + pequenos itens mágicos",
    cl: -2,
  },
  {
    id: "partilha-igual",
    label: "Partilha igual de tesouros + itens mágicos",
    cl: -3,
  },
  {
    id: "partilha-poderosos",
    label: "Parcela igual + bônus + itens mágicos poderosos",
    cl: -4,
  },
];

export const HENCHMAN_GOALS_TABLE_4_14: ModifierOption[] = [
  {
    id: "peq-grande-perigo",
    label: "Pequena recompensa, grande perigo",
    cl: 5,
  },
  { id: "peq-pouco-perigo", label: "Pequena recompensa, pouco perigo", cl: 3 },
  {
    id: "alguma-algum",
    label: "Alguma recompensa, algum perigo (padrão)",
    cl: 0,
  },
  { id: "grande-grande", label: "Grande recompensa, grande perigo", cl: -1 },
  { id: "grande-pouco", label: "Grande recompensa, pouco perigo", cl: -3 },
];

export const HENCHMAN_DUTIES_TABLE_4_15: ModifierOption[] = [
  {
    id: "carne-canhao",
    label: "Sempre na dianteira, tarefas servis / carne de canhão",
    cl: 5,
  },
  {
    id: "maior-parte-combate",
    label: "Carrega tochas e assume maior parte do combate",
    cl: 3,
  },
  {
    id: "igualdade-padrao",
    label: "Guarda, tarefas e combate em igualdade (padrão)",
    cl: 0,
  },
  {
    id: "compativel",
    label: "Tarefas compatíveis com sua perícia e nível",
    cl: -1,
  },
  {
    id: "protegido",
    label: "Igualdade plena; nunca exposto sem necessidade, protegido",
    cl: -3,
  },
];

export const HENCHMAN_COMPATIBILITY_TABLE_4_16: ModifierOption[] = [
  { id: "contrarias", label: "Disposições contrárias", cl: 5 },
  { id: "conflito", label: "Conflitos de disposição (ex.: B/N e M/N)", cl: 3 },
  { id: "neutra", label: "Traços neutros ou indiferentes (padrão)", cl: 0 },
  {
    id: "proxima",
    label: "Pensamento e disposição próximos (ex.: B/C e B/L)",
    cl: -1,
  },
  {
    id: "semelhante",
    label: "Mentalidade e disposição semelhantes",
    cl: -3,
  },
];

export interface HenchmanHireCalculation {
  baseInitialPo: number;
  adjustedInitialPo: number;
  monthlyPayPo: number;
  totalCl: number;
  breakdown: Array<{ label: string; cl: number }>;
}

export function calculateHenchmanHire(params: {
  henchmanClass: HenchmanClassOption;
  level: number;
  initialFee: ModifierOption;
  supplies: ModifierOption;
  treasure: ModifierOption;
  goals: ModifierOption;
  duties: ModifierOption;
  compatibility: ModifierOption;
  previousLoyaltyCl?: number;
  includeInitialFeeInCl?: boolean;
}): HenchmanHireCalculation {
  const level = Math.max(1, Math.round(params.level || 1));
  const payGroup = HENCHMAN_PAY_TABLE_4_10[params.henchmanClass.payGroup];
  const baseInitialPo = payGroup.initialPerLevelPo * level;
  const adjustedInitialPo = Number(
    (baseInitialPo * (params.initialFee.costMultiplier ?? 1)).toFixed(2),
  );
  const monthlyPayPo = Number((payGroup.monthlyPerLevelPo * level).toFixed(2));

  const includeInitial = params.includeInitialFeeInCl !== false;
  const breakdown: Array<{ label: string; cl: number }> = [];
  if (includeInitial) {
    breakdown.push({ label: "Taxa Inicial", cl: params.initialFee.cl });
  }
  breakdown.push(
    { label: "Suprimentos", cl: params.supplies.cl },
    { label: "Tesouro", cl: params.treasure.cl },
    { label: "Objetivos", cl: params.goals.cl },
    { label: "Responsabilidades", cl: params.duties.cl },
    { label: "Compatibilidade", cl: params.compatibility.cl },
  );
  if (
    params.previousLoyaltyCl !== undefined &&
    params.previousLoyaltyCl !== 0
  ) {
    breakdown.push({
      label: "Lealdade Anterior",
      cl: params.previousLoyaltyCl,
    });
  }

  const totalCl = breakdown.reduce((sum, item) => sum + item.cl, 0);

  return {
    baseInitialPo,
    adjustedInitialPo,
    monthlyPayPo,
    totalCl,
    breakdown,
  };
}

// Tabela 4.17: Classificação e Efeito de Lealdade (Capanga)
export interface LoyaltyTier {
  id: string;
  marginLabel: string;
  minMargin: number;
  maxMargin: number;
  nextCl: number;
  ratingLabel: string;
  response: string;
  tone: "danger" | "warning" | "neutral" | "positive" | "heroic";
  neverFleesMoral?: boolean;
}

export const HENCHMAN_LOYALTY_TABLE_4_17: LoyaltyTier[] = [
  {
    id: "fail-10",
    marginLabel: "Falha -10 ou pior",
    minMargin: Number.NEGATIVE_INFINITY,
    maxMargin: -10,
    nextCl: 4,
    ratingLabel: "Hostil / Traidor",
    response: "Despreza o personagem, fugirá ou tentará matá-lo.",
    tone: "danger",
  },
  {
    id: "fail-7-9",
    marginLabel: "Falha -7 a -9",
    minMargin: -9,
    maxMargin: -7,
    nextCl: 3,
    ratingLabel: "Prejudicado",
    response: "Demite-se a menos que as condições melhorem imediatamente.",
    tone: "danger",
  },
  {
    id: "fail-4-6",
    marginLabel: "Falha -4 a -6",
    minMargin: -6,
    maxMargin: -4,
    nextCl: 3,
    ratingLabel: "Indiferente",
    response: "Oferece-se para demissão; abandona o grupo em perigo de vida.",
    tone: "warning",
  },
  {
    id: "fail-1-3",
    marginLabel: "Falha -1 a -3",
    minMargin: -3,
    maxMargin: -1,
    nextCl: 2,
    ratingLabel: "Relutante",
    response: "Relutante em ajudar, lento para reagir.",
    tone: "warning",
  },
  {
    id: "exact-0",
    marginLabel: "Sucesso exato (+0)",
    minMargin: 0,
    maxMargin: 0,
    nextCl: 1,
    ratingLabel: "Razoável",
    response: "Razoavelmente satisfeito, resmunga um pouco.",
    tone: "neutral",
  },
  {
    id: "pass-1-3",
    marginLabel: "Sucesso +1 a +3",
    minMargin: 1,
    maxMargin: 3,
    nextCl: 1,
    ratingLabel: "Prestativo",
    response:
      "Trabalha bem com o personagem, prestativo, esforça-se além do básico.",
    tone: "positive",
  },
  {
    id: "pass-4-6",
    marginLabel: "Sucesso +4 a +6",
    minMargin: 4,
    maxMargin: 6,
    nextCl: -1,
    ratingLabel: "Muito Leal",
    response: "Muito leal, age com iniciativa, não se voltará contra o grupo.",
    tone: "positive",
  },
  {
    id: "pass-7-9",
    marginLabel: "Sucesso +7 a +9",
    minMargin: 7,
    maxMargin: 9,
    nextCl: -2,
    ratingLabel: "Partidário",
    response:
      "Forte e leal, serve sem questionar. Nunca foge por moral salvo colapso do grupo.",
    tone: "heroic",
    neverFleesMoral: true,
  },
  {
    id: "pass-10",
    marginLabel: "Sucesso +10+",
    minMargin: 10,
    maxMargin: Number.POSITIVE_INFINITY,
    nextCl: -3,
    ratingLabel: "Extremamente Leal",
    response:
      "Sacrificará a própria vida para salvar o personagem. Nunca foge por moral.",
    tone: "heroic",
    neverFleesMoral: true,
  },
];

export function evaluateHenchmanLoyalty(margin: number): LoyaltyTier {
  return (
    HENCHMAN_LOYALTY_TABLE_4_17.find(
      (tier) => margin >= tier.minMargin && margin <= tier.maxMargin,
    ) ?? HENCHMAN_LOYALTY_TABLE_4_17[4]
  );
}

// ---------------------------------------------------------------------------
// 7. MERCENÁRIOS — TABELAS 4.19 A 4.25 (GGC p. 89–92)
// ---------------------------------------------------------------------------

export interface MercenaryTypeOption {
  id: string;
  name: string;
  classReference: string;
  primaryCategory: "F" | "M" | "F/M" | "N";
  hitDie: number;
  weaponsCount: number;
  defaultAc: number;
  monthlyPayPo: number;
  payNote?: string;
  notes: string;
}

export const MERCENARY_TYPES_TABLE_4_19_4_20: MercenaryTypeOption[] = [
  {
    id: "trabalhador-porteiro",
    name: "Trabalhador / Porteiro",
    classReference: "Nenhum",
    primaryCategory: "F",
    hitDie: 4,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 1,
    notes: "Carrega suprimentos, monta acampamento e vigia carroças.",
  },
  {
    id: "escriba-merc",
    name: "Escriba",
    classReference: "Nenhum",
    primaryCategory: "M",
    hitDie: 4,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 1,
    notes:
      "Registra inventário, contratos, mapas e correspondência da companhia.",
  },
  {
    id: "arqueiro",
    name: "Arqueiro",
    classReference: "Combatente / Explorador",
    primaryCategory: "F",
    hitDie: 6,
    weaponsCount: 2,
    defaultAc: 12,
    monthlyPayPo: 3,
    notes: "Armado com arco curto, aljava e arma reserva.",
  },
  {
    id: "piqueiro",
    name: "Piqueiro / Infantaria de Lança",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 14,
    monthlyPayPo: 3,
    notes: "Infantaria de formação com pique/lança longa contra cavalaria.",
  },
  {
    id: "arqueiro-longo",
    name: "Arqueiro Longo",
    classReference: "Combatente / Explorador",
    primaryCategory: "F",
    hitDie: 6,
    weaponsCount: 2,
    defaultAc: 13,
    monthlyPayPo: 4,
    notes: "Atirador treinado em arco longo de guerra.",
  },
  {
    id: "batedor",
    name: "Batedor",
    classReference: "Combatente / Explorador",
    primaryCategory: "F",
    hitDie: 6,
    weaponsCount: 2,
    defaultAc: 13,
    monthlyPayPo: 4,
    notes: "Reconhecimento avançado, trilhas e patrulha de perímetro.",
  },
  {
    id: "homem-de-armas",
    name: "Homem de Armas / Guarda",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 15,
    monthlyPayPo: 5,
    notes:
      "Soldado padrão para escolta, guarnição de fortaleza e linha de frente.",
  },
  {
    id: "besteiro",
    name: "Besteiro",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 6,
    weaponsCount: 2,
    defaultAc: 14,
    monthlyPayPo: 5,
    notes: "Atirador de besta leve ou pesada; excelente em muralhas.",
  },
  {
    id: "cavaleiro-leve",
    name: "Cavaleiro Leve",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 14,
    monthlyPayPo: 5,
    notes:
      "Cavalaria rápida para flanqueamento, perseguição e escolta em estrada.",
  },
  {
    id: "academico-merc",
    name: "Acadêmico",
    classReference: "Nenhum",
    primaryCategory: "M",
    hitDie: 4,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 5,
    notes: "Estudioso a serviço permanente de uma expedição ou fortaleza.",
  },
  {
    id: "cirurgiao-merc",
    name: "Cirurgião de Campanha",
    classReference: "Nenhum",
    primaryCategory: "F",
    hitDie: 4,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 15,
    payNote: "Estimativa baseada em 1 po/dia com hospedagem (metade)",
    notes: "Cuida de tropas feridas após batalhas e previne infecções.",
  },
  {
    id: "cavaleiro-medio",
    name: "Cavaleiro Médio",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 15,
    monthlyPayPo: 7,
    notes: "Cavalaria com cota de malha, escudo e lança/espada.",
  },
  {
    id: "arqueiro-cavalo",
    name: "Arqueiro a Cavalo",
    classReference: "Combatente / Explorador",
    primaryCategory: "F",
    hitDie: 6,
    weaponsCount: 2,
    defaultAc: 13,
    monthlyPayPo: 8,
    notes: "Escaramuçador montado com arco composto.",
  },
  {
    id: "cavaleiro-pesado",
    name: "Cavaleiro Pesado",
    classReference: "Combatente",
    primaryCategory: "F",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 17,
    monthlyPayPo: 10,
    notes: "Cavalaria de choque fortemente blindada.",
  },
  {
    id: "cavaleiro-montado",
    name: "Cavaleiro Montado (Nobre/Guerra)",
    classReference: "Combatente / Cavaleiro",
    primaryCategory: "F",
    hitDie: 10,
    weaponsCount: 4,
    defaultAc: 18,
    monthlyPayPo: 15,
    notes: "Cavaleiro de elite com destrier e armadura completa.",
  },
  {
    id: "engenheiro-cerco",
    name: "Engenheiro de Cerco",
    classReference: "Artífice",
    primaryCategory: "M",
    hitDie: 6,
    weaponsCount: 1,
    defaultAc: 11,
    monthlyPayPo: 25,
    notes: "Constrói e opera catapultas, balistas, torres de cerco e sapa.",
  },
  {
    id: "capitao",
    name: "Capitão (Líder de Tropa)",
    classReference: "Combatente",
    primaryCategory: "F/M",
    hitDie: 10,
    weaponsCount: 5,
    defaultAc: 16,
    monthlyPayPo: 25,
    notes:
      "Ganha 1 nível de experiência a cada 5 homens comandados (GGC p. 90).",
  },
  {
    id: "conselheiro",
    name: "Conselheiro",
    classReference: "Nobre / Erudito",
    primaryCategory: "M",
    hitDie: 8,
    weaponsCount: 3,
    defaultAc: 11,
    monthlyPayPo: 50,
    notes: "Assessor político, militar ou administrativo de alto escalão.",
  },
  {
    id: "sabio-astrologo",
    name: "Sábio / Astrólogo Permanente",
    classReference: "Clérigo / Druida / Mago / Ilusionista",
    primaryCategory: "M",
    hitDie: 4,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 50,
    notes: "Erudito residente em fortaleza ou torre.",
  },
  {
    id: "artesao-merc",
    name: "Artesão Residente (Ferreiro/Armeiro)",
    classReference: "Nenhum",
    primaryCategory: "N",
    hitDie: 6,
    weaponsCount: 1,
    defaultAc: 10,
    monthlyPayPo: 10,
    payNote: "Tab. 4.20: 3 a 30 po/mês conforme ofício",
    notes: "Mantém armas, armaduras e equipamentos da companhia.",
  },
];

// Tabela 4.21: Efeito do Pagamento na Lealdade do Mercenário
export const MERCENARY_PAY_LOYALTY_TABLE_4_21: ModifierOption[] = [
  { id: "menos-metade", label: "Padrão − ½ (50%)", cl: 5, costMultiplier: 0.5 },
  {
    id: "menos-quarto",
    label: "Padrão − ¼ (75%)",
    cl: 2,
    costMultiplier: 0.75,
  },
  { id: "padrao", label: "Padrão (100%)", cl: 0, costMultiplier: 1 },
  {
    id: "mais-quarto",
    label: "Padrão + ¼ (125%)",
    cl: -1,
    costMultiplier: 1.25,
  },
  {
    id: "mais-metade",
    label: "Padrão + ½ (150%)",
    cl: -2,
    costMultiplier: 1.5,
  },
];

// Tabela 4.22: Condições e Suprimentos (Mercenário)
export const MERCENARY_SUPPLIES_TABLE_4_22: ModifierOption[] = [
  { id: "nenhum", label: "Nenhum suprimento", cl: 8 },
  { id: "minimo", label: "Mínimo, sem equipamento de classe", cl: 5 },
  { id: "basico", label: "Equipamento básico e algumas armas", cl: 3 },
  { id: "padrao", label: "Equipamento padrão, armas e viagem (padrão)", cl: 0 },
  {
    id: "completo",
    label: "Armas, viagem, gerais e itens de classe",
    cl: -1,
  },
  { id: "magico", label: "Equipamento completo + item(ns) mágico(s)", cl: -2 },
];

// Tabela 4.23: Classificação e Efeito (Mercenário)
export const MERCENARY_LOYALTY_TABLE_4_23: LoyaltyTier[] = [
  {
    id: "merc-fail-10",
    marginLabel: "Falha -10 ou pior",
    minMargin: Number.NEGATIVE_INFINITY,
    maxMargin: -10,
    nextCl: 6,
    ratingLabel: "Traição",
    response: "Trai o personagem, junta-se ao inimigo e/ou foge.",
    tone: "danger",
  },
  {
    id: "merc-fail-7-9",
    marginLabel: "Falha -7 a -9",
    minMargin: -9,
    maxMargin: -7,
    nextCl: 5,
    ratingLabel: "Desleal",
    response: "Foge ao primeiro sinal de perigo; pode trair.",
    tone: "danger",
  },
  {
    id: "merc-fail-4-6",
    marginLabel: "Falha -4 a -6",
    minMargin: -6,
    maxMargin: -4,
    nextCl: 5,
    ratingLabel: "Instável",
    response: "Foge se a batalha ficar difícil.",
    tone: "warning",
  },
  {
    id: "merc-fail-1-3",
    marginLabel: "Falha -1 a -3",
    minMargin: -3,
    maxMargin: -1,
    nextCl: 4,
    ratingLabel: "Hesitante",
    response: "Não foge salvo pressionado; exige segunda verificação.",
    tone: "warning",
  },
  {
    id: "merc-pass-0",
    marginLabel: "Sucesso exato (+0)",
    minMargin: 0,
    maxMargin: 0,
    nextCl: 2,
    ratingLabel: "Cumpre Contrato",
    response: "Não foge.",
    tone: "neutral",
  },
  {
    id: "merc-pass-1-3",
    marginLabel: "Sucesso +1 a +3",
    minMargin: 1,
    maxMargin: 3,
    nextCl: 1,
    ratingLabel: "Firme",
    response: "Às vezes útil, mantém-se firme na posição.",
    tone: "positive",
  },
  {
    id: "merc-pass-4-6",
    marginLabel: "Sucesso +4 a +6",
    minMargin: 4,
    maxMargin: 6,
    nextCl: -1,
    ratingLabel: "Confiável",
    response: "Não fugirá, aguenta firme em batalha, prestativo.",
    tone: "positive",
  },
  {
    id: "merc-pass-7-9",
    marginLabel: "Sucesso +7 a +9",
    minMargin: 7,
    maxMargin: 9,
    nextCl: -2,
    ratingLabel: "Apoiador",
    response: "Apoiador e disposto a enfrentar a batalha com bravura.",
    tone: "heroic",
  },
  {
    id: "merc-pass-10",
    marginLabel: "Sucesso +10+",
    minMargin: 10,
    maxMargin: Number.POSITIVE_INFINITY,
    nextCl: -3,
    ratingLabel: "Veterano Leal",
    response: "Muito leal, luta até perto do fim.",
    tone: "heroic",
  },
];

export function evaluateMercenaryLoyalty(margin: number): LoyaltyTier {
  return (
    MERCENARY_LOYALTY_TABLE_4_23.find(
      (tier) => margin >= tier.minMargin && margin <= tier.maxMargin,
    ) ?? MERCENARY_LOYALTY_TABLE_4_23[4]
  );
}

// Tabelas 4.7, 4.18 e 4.24: Moral Situacional (idênticas nas 3 seções do GGC!)
export const MORAL_SITUATIONAL_TABLE: ModifierOption[] = [
  { id: "extrema", label: "Extrema (morte certa ou prisão)", cl: 10 },
  { id: "dura", label: "Dura / Perigosa", cl: 5 },
  {
    id: "aventureira",
    label: "Aventureira (pode acabar bem ou mal)",
    cl: 0,
  },
  { id: "facil", label: "Fácil (pouco risco, alguma recompensa)", cl: -5 },
  {
    id: "benefica",
    label: "Benéfica (sem risco, certeza de grande recompensa)",
    cl: -10,
  },
];

// Tabela 4.25: Jogada de Moral e Reação (Mercenários, GGC p. 92)
export interface MoralReactionResult {
  id: string;
  rangeLabel: string;
  minFailure: number;
  maxFailure: number;
  title: string;
  response: string;
  tone: "positive" | "neutral" | "warning" | "danger";
}

export const MORAL_REACTION_TABLE_4_25: MoralReactionResult[] = [
  {
    id: "pass",
    rangeLabel: "Sucesso",
    minFailure: Number.NEGATIVE_INFINITY,
    maxFailure: -1,
    title: "Mantém a Posição",
    response:
      "Os mercenários permanecem em seu posto e continuam cumprindo as ordens.",
    tone: "positive",
  },
  {
    id: "fail-0-1",
    rangeLabel: "Falha por 0–1",
    minFailure: 0,
    maxFailure: 1,
    title: "Aguentam (Abalados)",
    response:
      "Eles aguentam, mas exigem novo teste de moral na próxima rodada em ND +1.",
    tone: "neutral",
  },
  {
    id: "fail-2-4",
    rangeLabel: "Falha por 2–4",
    minFailure: 2,
    maxFailure: 4,
    title: "Feridos Fogem",
    response:
      "Os feridos fogem; o restante permanece, mas exige novo teste na próxima rodada em ND +2.",
    tone: "warning",
  },
  {
    id: "fail-5-7",
    rangeLabel: "Falha por 5–7",
    minFailure: 5,
    maxFailure: 7,
    title: "Quebram Formação",
    response:
      "Os mercenários começam a correr quebrando formações; podem ser reagrupados com teste ND +5.",
    tone: "warning",
  },
  {
    id: "fail-8-16",
    rangeLabel: "Falha por 8–16",
    minFailure: 8,
    maxFailure: 16,
    title: "Retirada em Massa",
    response:
      "Fogem e recuam rapidamente, recusando-se a ser contidos ou parados.",
    tone: "danger",
  },
  {
    id: "fail-17",
    rangeLabel: "Falha por 17+",
    minFailure: 17,
    maxFailure: Number.POSITIVE_INFINITY,
    title: "Terror Abjeto",
    response: "Fogem em terror abjeto, não param nem respondem a nada.",
    tone: "danger",
  },
];

/**
 * Avalia o resultado de uma Jogada de Moral & Reação de Mercenários (Tab. 4.25).
 * @param margin `total - cd` (negativo = falhou por `Math.abs(margin)`).
 */
export function evaluateMercenaryMoralReaction(
  margin: number,
): MoralReactionResult {
  if (margin > 0) {
    return MORAL_REACTION_TABLE_4_25[0];
  }
  const failureAmount = Math.abs(margin);
  return (
    MORAL_REACTION_TABLE_4_25.find(
      (r) =>
        r.id !== "pass" &&
        failureAmount >= r.minFailure &&
        failureAmount <= r.maxFailure,
    ) ?? MORAL_REACTION_TABLE_4_25[MORAL_REACTION_TABLE_4_25.length - 1]
  );
}

export interface MercenaryHireCalculation {
  unitMonthlyPo: number;
  adjustedUnitMonthlyPo: number;
  quantity: number;
  months: number;
  monthlyTotalPo: number;
  totalContractPo: number;
  loyaltyCl: number;
  suggestedCaptainLevel: number;
}

export function calculateMercenaryHire(params: {
  mercenaryType: MercenaryTypeOption;
  quantity: number;
  months: number;
  payModifier: ModifierOption;
  suppliesModifier: ModifierOption;
  previousLoyaltyCl?: number;
  customUnitMonthlyPo?: number;
}): MercenaryHireCalculation {
  const quantity = Math.max(1, Math.round(params.quantity || 1));
  const months = Math.max(1, Math.round(params.months || 1));
  const unitMonthlyPo = Math.max(
    0.1,
    params.customUnitMonthlyPo ?? params.mercenaryType.monthlyPayPo,
  );
  const adjustedUnitMonthlyPo = Number(
    (unitMonthlyPo * (params.payModifier.costMultiplier ?? 1)).toFixed(2),
  );
  const monthlyTotalPo = Number((adjustedUnitMonthlyPo * quantity).toFixed(2));
  const totalContractPo = Number((monthlyTotalPo * months).toFixed(2));
  const loyaltyCl =
    params.payModifier.cl +
    params.suppliesModifier.cl +
    (params.previousLoyaltyCl ?? 0);
  const suggestedCaptainLevel = Math.max(1, Math.floor(quantity / 5));

  return {
    unitMonthlyPo,
    adjustedUnitMonthlyPo,
    quantity,
    months,
    monthlyTotalPo,
    totalContractPo,
    loyaltyCl,
    suggestedCaptainLevel,
  };
}

// ---------------------------------------------------------------------------
// 8. GERADOR DE VIDA DO PNJ — TABELAS 4.29, 4.30 e 4.31 (GGC p. 94–95)
// ---------------------------------------------------------------------------

export interface NpcLifeProfile {
  name: string;
  race: string;
  disposition: string;
  background: string;
  personality: [string, string, string];
}

export const DEFAULT_NPC_PROFILE: NpcLifeProfile = {
  name: "Aldric Pedraverde",
  race: "Humano",
  disposition: "Neutro",
  background: "Plebeu",
  personality: ["Confiável", "Atencioso", "Deliberativo"],
};

export interface RollTableEntry {
  min: number;
  max: number;
  value: string;
}

// Tabela 4.29: Antecedente (d20)
export const NPC_BACKGROUNDS_TABLE_4_29: RollTableEntry[] = [
  { min: 1, max: 2, value: "Burocrata" },
  { min: 3, max: 4, value: "Rufião" },
  { min: 5, max: 6, value: "Plebeu" },
  { min: 7, max: 8, value: "Comerciante" },
  { min: 9, max: 10, value: "Mago / Erudito" },
  { min: 11, max: 12, value: "Presbítero / Clérigo" },
  { min: 13, max: 14, value: "Soldado" },
  { min: 15, max: 16, value: "Hípico / Cavaleiro" },
  { min: 17, max: 18, value: "Nobre Menor" },
  { min: 19, max: 20, value: "Nobre Maior" },
];

// Tabela 4.30: Disposição (d20)
export const NPC_DISPOSITIONS_TABLE_4_30: RollTableEntry[] = [
  { min: 1, max: 1, value: "Leal/Mau" },
  { min: 2, max: 3, value: "Caótico/Mau" },
  { min: 4, max: 5, value: "Neutro/Mau" },
  { min: 6, max: 6, value: "Neutro" },
  { min: 7, max: 11, value: "Caótico/Neutro" },
  { min: 12, max: 12, value: "Leal/Neutro" },
  { min: 13, max: 14, value: "Neutro/Bom" },
  { min: 15, max: 19, value: "Caótico/Bom" },
  { min: 20, max: 20, value: "Leal/Bom" },
];

// Tabela 4.31: Personalidade (d20 — rolar 3 vezes sem contradições)
export const NPC_PERSONALITIES_TABLE_4_31: string[] = [
  "Ansioso",
  "Tímido",
  "Temeroso",
  "Barulhento",
  "Impulsivo",
  "Severo",
  "Temperamental",
  "Briguento",
  "Julgador",
  "Cético",
  "Deliberativo",
  "Confiável",
  "Fala suave",
  "Atencioso",
  "Romântico",
  "Corajoso",
  "Intuitivo",
  "Entusiasmado",
  "Compassivo",
  "Misericordioso",
];

// Pares contraditórios evitados ao gerar os 3 traços (GGC p. 95)
const PERSONALITY_CONFLICTS: Array<[string, string]> = [
  ["Tímido", "Barulhento"],
  ["Temeroso", "Corajoso"],
  ["Impulsivo", "Deliberativo"],
  ["Barulhento", "Fala suave"],
  ["Severo", "Misericordioso"],
  ["Briguento", "Fala suave"],
  ["Cético", "Romântico"],
  ["Julgador", "Compassivo"],
  ["Ansioso", "Deliberativo"],
];

export const NPC_RACES = [
  "Humano",
  "Anão",
  "Elfo",
  "Gnomo",
  "Halfling",
  "Meio-Elfo",
  "Meio-Orc",
] as const;

const NPC_FIRST_NAMES = [
  "Aldric",
  "Bram",
  "Cedric",
  "Dorian",
  "Edric",
  "Fenris",
  "Garrick",
  "Horat",
  "Ivor",
  "Joren",
  "Kaelen",
  "Loric",
  "Merrick",
  "Nolan",
  "Orin",
  "Perrin",
  "Ronan",
  "Soren",
  "Torin",
  "Ulric",
  "Aeliana",
  "Bryn",
  "Cora",
  "Dahlia",
  "Elara",
  "Freya",
  "Gwen",
  "Helena",
  "Isolde",
  "Jora",
  "Kira",
  "Lyra",
  "Maren",
  "Nadia",
  "Olga",
  "Petra",
  "Rowena",
  "Sera",
  "Talia",
  "Yara",
];

const NPC_SURNAMES = [
  "Pedraverde",
  "Ferroforte",
  "Manto Cinza",
  "da Colina",
  "Valefrio",
  "do Moinho",
  "Lança Curta",
  "Olho Vivo",
  "Carvalho",
  "Vento Sul",
  "Barba Ruiva",
  "de Petersboro",
  "Ponte Alta",
  "Lobo Pardo",
  "Escudo Velho",
  "do Porto",
  "Corvo Negro",
  "Ribeiro",
  "Martelo",
  "Espinho",
];

function rollD20(rng: () => number = Math.random): number {
  return Math.floor(rng() * 20) + 1;
}

export function rollNpcName(rng: () => number = Math.random): string {
  const first = NPC_FIRST_NAMES[Math.floor(rng() * NPC_FIRST_NAMES.length)];
  const surname = NPC_SURNAMES[Math.floor(rng() * NPC_SURNAMES.length)];
  return `${first} ${surname}`;
}

export function rollNpcRace(rng: () => number = Math.random): string {
  // Humanos mais frequentes (~55%), demais raças ~45%
  const r = rng();
  if (r < 0.55) return "Humano";
  const others = NPC_RACES.slice(1);
  return others[Math.floor(rng() * others.length)];
}

export function rollNpcBackground(rng: () => number = Math.random): string {
  const d = rollD20(rng);
  return (
    NPC_BACKGROUNDS_TABLE_4_29.find((e) => d >= e.min && d <= e.max)?.value ??
    "Plebeu"
  );
}

export function rollNpcDisposition(rng: () => number = Math.random): string {
  const d = rollD20(rng);
  return (
    NPC_DISPOSITIONS_TABLE_4_30.find((e) => d >= e.min && d <= e.max)?.value ??
    "Neutro"
  );
}

export function traitsConflict(a: string, b: string): boolean {
  if (a === b) return true;
  return PERSONALITY_CONFLICTS.some(
    ([x, y]) => (x === a && y === b) || (x === b && y === a),
  );
}

export function rollNpcPersonality(
  rng: () => number = Math.random,
): [string, string, string] {
  const chosen: string[] = [];
  let guard = 0;
  while (chosen.length < 3 && guard < 100) {
    guard += 1;
    const candidate =
      NPC_PERSONALITIES_TABLE_4_31[
        Math.floor(rng() * NPC_PERSONALITIES_TABLE_4_31.length)
      ];
    if (!chosen.some((existing) => traitsConflict(existing, candidate))) {
      chosen.push(candidate);
    }
  }
  while (chosen.length < 3) {
    const fallback = NPC_PERSONALITIES_TABLE_4_31.find(
      (t) => !chosen.includes(t),
    );
    if (!fallback) break;
    chosen.push(fallback);
  }
  return [chosen[0], chosen[1], chosen[2]];
}

export function generateNpcProfile(
  rng: () => number = Math.random,
): NpcLifeProfile {
  return {
    name: rollNpcName(rng),
    race: rollNpcRace(rng),
    disposition: rollNpcDisposition(rng),
    background: rollNpcBackground(rng),
    personality: rollNpcPersonality(rng),
  };
}

export function formatPo(value: number): string {
  if (!Number.isFinite(value)) return "0 PO";
  const rounded = Number(value.toFixed(2));
  if (rounded > 0 && rounded < 1) {
    const pp = Number((rounded * 10).toFixed(1));
    return `${String(pp).replace(".", ",")} PP`;
  }
  return `${String(rounded).replace(".", ",")} PO`;
}
