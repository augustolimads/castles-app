import type { CompendiumCategory } from "./types";

export interface CompendiumTemplate {
  id: string;
  category: CompendiumCategory;
  label: string;
  content: string;
}

const TEMPLATES: CompendiumTemplate[] = [
  {
    id: "regra-padrao",
    category: "regras",
    label: "Regra Padrão",
    content: [
      "## Resumo",
      "Descreva rapidamente quando esta regra se aplica.",
      "",
      "## Mecânica",
      "- Condição:",
      "- Modificador / Teste:",
      "",
      "## Exemplos",
      "Explique um caso prático de mesa.",
    ].join("\n"),
  },
  {
    id: "item-padrao",
    category: "itens",
    label: "Item Padrão",
    content: [
      "## Descrição",
      "Aparência, material e uso típico.",
      "",
      "## Propriedades Especiais",
      "- Efeito adicional ou restrição.",
    ].join("\n"),
  },
  {
    id: "feitico-padrao",
    category: "feitiços",
    label: "Feitiço Padrão",
    content: [
      "- **Tempo de Conjuração:** 1 ação",
      "- **Alcance:** 18 m",
      "- **Duração:** Instantânea",
      "- **Jogada de Proteção:** Nenhuma",
      "",
      "## Efeito",
      "Descreva o efeito completo da magia.",
    ].join("\n"),
  },
  {
    id: "raca-padrao",
    category: "raças",
    label: "Raça Padrão",
    content: [
      "## Cultura e Origem",
      "Breve história, costumes e relações com outros povos.",
      "",
      "## Notas de Interpretação",
      "- Traços comuns de personalidade.",
    ].join("\n"),
  },
  {
    id: "habilidade-padrao",
    category: "habilidades",
    label: "Habilidade Padrão",
    content: [
      "## Funcionamento",
      "Descreva o teste, atributo associado e bônus concedidos.",
    ].join("\n"),
  },
  {
    id: "monstro-padrao",
    category: "monstros",
    label: "Monstro Padrão",
    content: [
      "## Combate",
      "Táticas preferidas e ataques especiais.",
      "",
      "## Habitat e Comportamento",
      "Como esta criatura vive e interage com aventureiros.",
    ].join("\n"),
  },
  {
    id: "classe-padrao",
    category: "classes",
    label: "Classe Padrão",
    content: [
      "## Papel no Grupo",
      "Descreva o estilo de jogo e pontos fortes da classe.",
      "",
      "## Notas de Evolução",
      "Observações sobre magias, equipamentos ou restrições.",
    ].join("\n"),
  },
  {
    id: "lista-padrao",
    category: "listas",
    label: "Lista / Kit Padrão",
    content: [
      "## Objetivo da Lista",
      "Descreva para que serve este agrupamento (ex.: loja de vila, kit inicial, encontro).",
    ].join("\n"),
  },
];

export function getTemplatesByCategory(
  category: CompendiumCategory,
): CompendiumTemplate[] {
  return TEMPLATES.filter((template) => template.category === category);
}

export function createTemplateDocument(
  category: CompendiumCategory,
  templateId?: string,
): string {
  const categoryTemplates = getTemplatesByCategory(category);
  const selected =
    categoryTemplates.find((item) => item.id === templateId) ??
    categoryTemplates[0];
  return selected?.content ?? "";
}
