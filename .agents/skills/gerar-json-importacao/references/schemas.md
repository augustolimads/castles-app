# Schemas de Importação em Lote — Castles & Crusades App

Sempre valide o schema real no código-fonte antes de gerar novos lotes, pois os tipos podem evoluir.

---

## 1. Monstros (`src/modules/compendium-v2/domain/monster-import.ts`)

- **Formato raiz**: `[ ... ]` ou `{ "monsters": [ ... ] }`
- **Limite da API** (`/api/compendium-v2/import-monsters`): máximo **200 monstros** por requisição (o modal envia em lotes de 100).
- **Upsert**: por `id` ou `name` normalizado (`slugify`).
- **Habilidades**: `traits` aceita IDs existentes **ou nomes** (habilidades novas são criadas automaticamente).

```json
[
  {
    "name": "Ciclope",
    "shortDescription": "2 garras (1d4), por arma (3d6)",
    "level": 9,
    "ac": 15,
    "hp": 45,
    "mr": 0,
    "savingThrow": "físico",
    "inteligencia": "Baixa",
    "movement": "12 m",
    "disposition": "Caótico/Mau",
    "sanity": "N/A",
    "weather": "Qualquer",
    "biome": "Montanhas, Cavernas",
    "quantity": "1-4",
    "xp": "1.200+9",
    "treasure": "Tipo 6",
    "tags": ["gigante", "montanhas", "cavernas"],
    "traits": ["Baixa Visibilidade", "Força Descomunal"],
    "completeDescription": "- **Tipo:** Gigante\n- **Ataques:** 2 garras (1d4), por arma (3d6)\n- **Tamanho:** Grande\n\n## Descrição\n..."
  }
]
```

Campos obrigatórios / regras:
- `name` (obrigatório, não vazio)
- `level`, `ac`, `hp` (>= 1), `mr`: numéricos
- `savingThrow`: `"físico"` ou `"mental"`
- `tags`, `traits`: arrays de strings

---

## 2. Feitiços (`src/modules/compendium-v2/domain/spell-import.ts`)

- **Formato raiz**: `[ ... ]`, `{ "spells": [ ... ] }` ou `{ "feiticos": [ ... ] }`
- **Limite da API** (`/api/compendium-v2/import-spells`): máximo **200 feitiços** por requisição (o modal envia em lotes de 100).
- **Upsert**: por `id` ou `name` normalizado (`slugify`) — sem duplicar feitiços multi-classe!
- **Classes/Níveis**: informe `classes: [{ "type": "clerigo" | "druida" | "mago" | "ilusionista", "level": 0..9 }]`.
- **Metadados de conjuração**: colocados no topo de `completeDescription` em Markdown (`Classes`, `Reversível`, `Tempo de Conjuração`, `Alcance`, `Área de Efeito`, `Duração`, `Jogada de Proteção`, `Resistência à Magia`, `Componentes`).

```json
[
  {
    "name": "Viagem Pelo Vento",
    "shortDescription": "Transforma o corpo em uma forma leve como o ar para viajar pelos ventos.",
    "classes": [
      { "type": "clerigo", "level": 6 },
      { "type": "druida", "level": 7 },
      { "type": "ilusionista", "level": 8 }
    ],
    "tags": ["clerigo", "nivel-6", "druida", "nivel-7", "ilusionista", "nivel-8", "livro-do-jogador"],
    "completeDescription": "- **Classes:** Clérigo 6º, Druida 7º, Ilusionista 8º\n- **Tempo de Conjuração:** 1 rd\n- **Alcance:** Toque\n...\n\n## Descrição\n\n..."
  }
]
```

---

## 3. Tabelas de Rolagem (`src/modules/tabelas/domain/table-import.ts`)

- **Formato raiz**: `[ ... ]`, `{ "tables": [ ... ] }` ou `{ "tabelas": [ ... ] }`
- **Upsert**: por `id` ou `name` normalizado (sem acentos, minúsculo).
- **Sub-tabelas**: linhas com `"type": "table"` podem usar `"targetTableName": "<Nome Exato>"` (resolvido automaticamente contra tabelas do mesmo lote ou já salvas) ou `"targetTableId"`.

```json
[
  {
    "name": "Familiar Invocado",
    "description": "Tabela do feitiço Invocar Familiar (Livro do Jogador, p. 181).",
    "formula": "1d20",
    "drawWithReplacement": true,
    "displayRollToLog": true,
    "tags": ["livro-do-jogador", "feitiço", "mago", "familiar"],
    "rows": [
      { "rangeMin": 1, "rangeMax": 3, "text": "Gato — Visão noturna..." },
      {
        "rangeMin": 20,
        "rangeMax": 20,
        "type": "table",
        "targetTableName": "Bestas Mágicas (Familiar)",
        "text": "Besta Mágica — Rolar na sub-tabela Bestas Mágicas (Familiar)"
      }
    ]
  }
]
```

Regras de validação:
- `name` (obrigatório), `rows` (array com >= 1 linha).
- `formula`: válida em `parseRollFormula` (ex.: `1d4`, `1d8`, `1d10`, `1d20`, `1d100`, `1d20+80`, `2d6`).
- Cada linha pode informar `rangeMin` + `rangeMax` (preferido) ou atalho `range: "1-3"` / `[1, 3]`; `weight` é calculado automaticamente como `rangeMax - rangeMin + 1` se omitido.

---

## 3. Outras Categorias do Compendium v2 (`src/modules/compendium-v2/domain/types.ts`)

Todas compartilham os campos base:
- `name` (`string`), `category` (`CompendiumCategory`), `shortDescription` (`string`), `completeDescription` (`string`, Markdown), `tags` (`string[]`), `thumbnail` (`string`, opcional), `dmScreen` (`boolean`, opcional).

Campos específicos por categoria:

| Categoria | Campos adicionais |
| --- | --- |
| `itens` | `type` (`alojamento` \| `equipamento` \| `armadura` \| `arma` \| `transporte` \| `roupas` \| `provisoes` \| `municao` \| `distancia` \| `elmo` \| `escudo` \| `estabulo`), `effect` (`string`), `gold` (`number`), `ev` (`number \| null`) |
| `feitiços` | `level` (`number`, 0–9), `type` (`clerigo` \| `druida` \| `mago` \| `ilusionista`) |
| `habilidades` | `type` (`string`, origem/categoria da habilidade) |
| `raças` | `attributes` (`string`), `languages` (`string[]`), `size` (`string`), `movement` (`string`), `typicalClasses` (`string`), `classMod` (`string`), `vision` (`string`), `traits` (`string[]`) |
| `classes` | `hitDice` (`string`), `disposition` (`string`), `primaryAttribute` (`string`), `weapons` (`string`), `armor` (`string`), `levels` (`Array<{ level, newHP, attackBonus, experience }>`), `traits` (`string[]`) |
| `regras` | *(apenas campos base; ideal para usar `dmScreen: true` quando for referência de Escudo do Mestre)* |
| `listas` | `listTag` (`string`, tag que agrupa membros da lista) |
