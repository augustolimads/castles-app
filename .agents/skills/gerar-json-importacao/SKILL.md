---
name: gerar-json-importacao
description: >-
  Extrai dados de PDFs, livros ou textos de RPG e gera arquivos JSON prontos
  para importação em lote no Castles & Crusades App (Monstros, Tabelas de
  Rolagem e futuras entidades do Compendium v2 como itens, feitiços,
  habilidades, raças, classes, regras e listas). Use esta skill sempre que o
  usuário pedir para extrair conteúdo de um livro/PDF e gerar JSONs para subir
  ou importar em lote no sistema.
---

# Gerar JSON de Importação em Lote (Castles & Crusades App)

Fluxo padronizado para extrair conteúdo de fontes (ex.: PDFs em `tmp/`) e gerar arquivos `.json` validados e prontos para upload nos importadores em lote da aplicação.

## 1. Identificar o alvo e o parser oficial

Antes de gerar qualquer JSON, confirme o destino e leia o schema/parser atual no repositório (consulte [schemas.md](./references/schemas.md) para o resumo rápido):

- **Monstros (Compendium v2)**: `src/modules/compendium-v2/domain/monster-import.ts` (limite da API: **200 por requisição**; lotes recomendados de 30–100 itens por arquivo).
- **Feitiços (Compendium v2)**: `src/modules/compendium-v2/domain/spell-import.ts` (suporta múltiplas classes/níveis em `classes: [{ type, level }]`; limite da API: **200 por requisição**; lotes recomendados de 35–100 itens por arquivo).
- **Tabelas de Rolagem (`/tabelas`)**: `src/modules/tabelas/domain/table-import.ts` (suporta vínculo de sub-tabelas por `targetTableName`).
- **Outras categorias do Compendium v2** (`itens`, `habilidades`, `raças`, `classes`, `regras`, `listas`): verificar `src/modules/compendium-v2/domain/types.ts`. Caso a categoria ainda não tenha um modal/parser de importação em lote, pergunte se o usuário quer apenas os JSONs no formato da entidade ou também o importador seguindo o padrão de `monster-import.ts` / `spell-import.ts` + `import-compendium-modal.tsx`.

## 2. Extrair os dados da fonte com precisão

Para PDFs (como os arquivos em `tmp/`):

1. Use `pdftotext -layout "<arquivo.pdf>"` para leitura rápida e busca de seções/tabelas.
2. Quando o PDF tiver **múltiplas colunas** ou tabelas densas (ex.: blocos de monstros, tabelas de Teletransporte, listas de itens/feitiços), use `pdftotext -bbox-layout` e parseie o XML pelas coordenadas `xMin`/`yMin` para não misturar colunas.
3. Confirme a cobertura completa (ex.: todas as letras A–Z, todas as páginas da seção, ou filtro solicitado pelo usuário).

## 3. Limpar artefatos de PDF/OCR sem corromper o português

Antes de gravar os JSONs finais:

1. Audite todas as palavras hifenizadas (`\p{L}+-\p{Ll}+`).
2. Corrija **apenas** quebras de linha do PDF (ex.: `co-municar` → `comunicar`, `re-veste` → `reveste`, `pe-nalidade` → `penalidade`, `pos-suem` → `possuem`, `sub-terrâneos` → `subterrâneos`).
3. **Preserve** compostos legítimos (`meio-elfo`, `morto-vivo`, `bem-sucedido`, `guarda-costas`, `pau-a-pique`) e pronomes enclíticos (`torna-se`, `matá-lo`, `fazê-lo`).
4. Para **Tabelas de Rolagem**, verifique se os intervalos `[rangeMin, rangeMax]` cobrem continuamente do mínimo ao máximo da fórmula (`getFormulaMinTotal` até `getFormulaMaxTotal`) sem lacunas. Se o livro tiver erro de impressão, corrija a lacuna e registre uma nota curta na `description`.

## 4. Salvar arquivos organizados em `tmp/`

- Salve os arquivos prontos para revisão em `tmp/<tipo>-json/`:
  - Monstros: `tmp/monstros-json/01-monstros-A-B.json`, `02-monstros-C-D.json`, ...
  - Tabelas: `tmp/tabelas-json/tabelas-<origem>.json`
  - Itens / Feitiços / outros: `tmp/<categoria>-json/01-<categoria>-<bloco>.json`
- Formate com `JSON.stringify(data, null, 2) + "\n"` em UTF-8.
- Remova quaisquer arquivos temporários intermediários criados em `/tmp` ao finalizar.

## 5. Validar obrigatoriamente contra o parser do projeto

Execute o validador embutido antes de responder ao usuário:

```bash
node --experimental-strip-types .agents/skills/gerar-json-importacao/scripts/validate-json.mjs --type <monstros|feiticos|tabelas|compendium> <arquivo-ou-pasta>
```

Confirme:
- **0 erros** no parser oficial;
- **0 avisos** de nomes duplicados no mesmo arquivo;
- Para tabelas: intervalos contíguos cobrindo 100% da fórmula e todos os `targetTableName` resolvidos;
- Auditoria de hifenização revisada.

## 6. Entregar resumo pronto para revisão

Responda com:
- Tabela listando cada arquivo gerado (com link clicável `file://`), quantidade de itens, recorte (letras/páginas) e status de validação;
- Observações sobre eventuais erratas do PDF ou vínculos entre itens/sub-tabelas;
- Indicação direta de onde subir no app (ex.: botão **Importar JSON** em `/compendium` ou `/tabelas`).
