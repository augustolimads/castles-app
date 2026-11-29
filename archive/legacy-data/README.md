# Dados Estáticos Arquivados (Legado)

Os arquivos nesta pasta foram migrados para o catálogo global do **Compendium** no Cloud Firestore (`compendiumGlobal`) por meio de [`scripts/seed-compendium.ts`](../../scripts/seed-compendium.ts).

Nenhum arquivo ativo do aplicativo importa mais estes módulos — eles foram mantidos aqui apenas para conferência antes da exclusão definitiva.

## Arquivos Arquivados

| Arquivo | Origem anterior | Destino no Compendium (Firestore) |
| :--- | :--- | :--- |
| `dmTopics.ts` | `src/modules/dm-screen/dmTopics.ts` | `regras` (com `dmScreen: true`) |
| `items.ts` | `src/modules/itens/items.ts` | `itens` (353 itens) |
| `feiticos.ts` | `src/modules/feiticos/feiticos.ts` | `feitiços` |
| `spells-example.json` | `public/spells-example.json` | `feitiços` (mesclado com `feiticos.ts` e `spellsByClass` de `gameData.ts`) |
| `races.ts` | `src/modules/compendium/races.ts` | `raças` + `habilidades` (vinculadas via `traits[]`) |
| `charClasses.ts` | `src/modules/compendium/charClasses.ts` | `classes` + `habilidades` (vinculadas via `traits[]`) |
| `monsters.ts` | `src/modules/compendium/monsters.ts` | `monstros` + `habilidades` (vinculadas via `traits[]`) |

> **Nota:** `src/modules/data/gameData.ts` foi mantido no projeto porque também contém fórmulas de atributos, idade, altura, peso, PV e tesouro usadas no Construtor de Aventureiro (os nomes de feitiços de `spellsByClass` foram apenas copiados no seed).
