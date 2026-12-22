#!/usr/bin/env node
/**
 * Valida arquivos JSON de importação em lote diretamente contra os parsers
 * TypeScript do Castles & Crusades App.
 *
 * Uso:
 *   node --experimental-strip-types .agents/skills/gerar-json-importacao/scripts/validate-json.mjs --type monstros tmp/monstros-json
 *   node --experimental-strip-types .agents/skills/gerar-json-importacao/scripts/validate-json.mjs --type tabelas tmp/tabelas-json
 *   node --experimental-strip-types .agents/skills/gerar-json-importacao/scripts/validate-json.mjs --type compendium tmp/itens-json
 */

import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO_ROOT = process.cwd();

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = `${path.resolve(REPO_ROOT, "src", specifier.slice(2))}.ts`;
      return { url: pathToFileURL(target).href, shortCircuit: true };
    }
    if (
      specifier.startsWith("./") &&
      !specifier.endsWith(".ts") &&
      context.parentURL?.endsWith(".ts")
    ) {
      const target = path.resolve(
        path.dirname(new URL(context.parentURL).pathname),
        `${specifier}.ts`,
      );
      return { url: pathToFileURL(target).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const args = process.argv.slice(2);
const typeIdx = args.indexOf("--type");
const importType = typeIdx !== -1 ? args[typeIdx + 1] : null;
const targetArg = args.find(
  (arg, idx) => arg !== "--type" && idx !== typeIdx + 1,
);

if (
  !importType ||
  ![
    "monstros",
    "feiticos",
    "classes",
    "racas",
    "itens",
    "tabelas",
    "compendium",
  ].includes(importType) ||
  !targetArg
) {
  console.error(
    "Uso: node --experimental-strip-types validate-json.mjs --type <monstros|feiticos|classes|racas|itens|tabelas|compendium> <arquivo-ou-pasta>",
  );
  process.exit(1);
}

const resolvedTarget = path.resolve(REPO_ROOT, targetArg);
if (!fs.existsSync(resolvedTarget)) {
  console.error(`Caminho não encontrado: ${resolvedTarget}`);
  process.exit(1);
}

const files = fs.statSync(resolvedTarget).isDirectory()
  ? fs
      .readdirSync(resolvedTarget)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => path.join(resolvedTarget, f))
  : [resolvedTarget];

if (files.length === 0) {
  console.error("Nenhum arquivo .json encontrado.");
  process.exit(1);
}

// Prefixos comuns de quebra de linha em PDF em português (para alerta informativo)
const SUSPICIOUS_HYPHEN_RE =
  /(?<!\p{L})(?:co|re|pe|pos|pre|ex|sem|sub|super|auto|anti|mal)-\p{Ll}+/gu;
const ALLOWED_COMPOUNDS = new Set([
  "ex-aliados",
  "anti-magia",
  "anti-vidência",
  "mal-humorado",
  "mal-humorada",
  "mal-humorados",
  "mal-humoradas",
  "mal-entendidos",
  "mal-sucedida",
  "mal-sucedido",
  "sub-raça",
  "sub-raças",
  "sub-chefes",
  "sub-chefe",
  "sub-tabela",
  "sub-tabelas",
]);

function findSuspiciousHyphens(text) {
  if (typeof text !== "string") return [];
  const hits = [];
  for (const m of text.matchAll(SUSPICIOUS_HYPHEN_RE)) {
    const token = m[0];
    if (!ALLOWED_COMPOUNDS.has(token.toLowerCase())) {
      hits.push(token);
    }
  }
  return hits;
}

let hasFailure = false;
let grandTotal = 0;

if (importType === "monstros") {
  const { parseMonsterImportJson, MAX_MONSTERS_PER_API_BATCH } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/monster-import.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseMonsterImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const suspicious = new Set();
    for (const m of result.monsters) {
      for (const h of findSuspiciousHyphens(m.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(m.completeDescription)) suspicious.add(h);
    }

    const overBatch = result.monsters.length > MAX_MONSTERS_PER_API_BATCH;
    if (overBatch) hasFailure = true;

    grandTotal += result.monsters.length;
    console.log(
      `${overBatch ? "WARN" : "OK"} ${rel}: ${result.monsters.length} monstros | avisos: ${result.warnings.length} | hifens suspeitos: ${suspicious.size}`,
    );
    if (overBatch) {
      console.error(
        `  ! Excede limite de ${MAX_MONSTERS_PER_API_BATCH} monstros por lote da API.`,
      );
    }
    if (result.warnings.length > 0) {
      for (const w of result.warnings) console.warn(`  ! ${w}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "feiticos") {
  const { parseSpellImportJson, MAX_SPELLS_PER_API_BATCH } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/spell-import.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseSpellImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const suspicious = new Set();
    let multiClass = 0;
    for (const s of result.spells) {
      if (s.classes.length > 1) multiClass += 1;
      for (const h of findSuspiciousHyphens(s.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(s.completeDescription)) suspicious.add(h);
    }

    const overBatch = result.spells.length > MAX_SPELLS_PER_API_BATCH;
    if (overBatch) hasFailure = true;

    grandTotal += result.spells.length;
    console.log(
      `${overBatch ? "WARN" : "OK"} ${rel}: ${result.spells.length} feitiços (${multiClass} multi-classe) | avisos: ${result.warnings.length} | hifens suspeitos: ${suspicious.size}`,
    );
    if (overBatch) {
      console.error(
        `  ! Excede limite de ${MAX_SPELLS_PER_API_BATCH} feitiços por lote da API.`,
      );
    }
    if (result.warnings.length > 0) {
      for (const w of result.warnings) console.warn(`  ! ${w}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "classes") {
  const { parseClassImportJson, MAX_CLASSES_PER_API_BATCH } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/class-import.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseClassImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const suspicious = new Set();
    let totalAbilities = 0;
    for (const c of result.classes) {
      for (const h of findSuspiciousHyphens(c.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(c.completeDescription)) suspicious.add(h);
      totalAbilities += c.abilities.length;
      for (const ab of c.abilities) {
        for (const h of findSuspiciousHyphens(ab.shortDescription)) suspicious.add(h);
        for (const h of findSuspiciousHyphens(ab.completeDescription)) suspicious.add(h);
      }
    }

    const overBatch = result.classes.length > MAX_CLASSES_PER_API_BATCH;
    if (overBatch) hasFailure = true;

    grandTotal += result.classes.length;
    console.log(
      `${overBatch ? "WARN" : "OK"} ${rel}: ${result.classes.length} classes (${totalAbilities} habilidades) | avisos: ${result.warnings.length} | hifens suspeitos: ${suspicious.size}`,
    );
    if (overBatch) {
      console.error(
        `  ! Excede limite de ${MAX_CLASSES_PER_API_BATCH} classes por lote da API.`,
      );
    }
    if (result.warnings.length > 0) {
      for (const w of result.warnings) console.warn(`  ! ${w}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "racas") {
  const { parseRaceImportJson, MAX_RACES_PER_API_BATCH } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/race-import.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseRaceImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const suspicious = new Set();
    let totalAbilities = 0;
    for (const r of result.races) {
      for (const h of findSuspiciousHyphens(r.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(r.completeDescription)) suspicious.add(h);
      totalAbilities += r.abilities.length;
      for (const ab of r.abilities) {
        for (const h of findSuspiciousHyphens(ab.shortDescription)) suspicious.add(h);
        for (const h of findSuspiciousHyphens(ab.completeDescription)) suspicious.add(h);
      }
    }

    const overBatch = result.races.length > MAX_RACES_PER_API_BATCH;
    if (overBatch) hasFailure = true;

    grandTotal += result.races.length;
    console.log(
      `${overBatch ? "WARN" : "OK"} ${rel}: ${result.races.length} raças (${totalAbilities} habilidades) | avisos: ${result.warnings.length} | hifens suspeitos: ${suspicious.size}`,
    );
    if (overBatch) {
      console.error(
        `  ! Excede limite de ${MAX_RACES_PER_API_BATCH} raças por lote da API.`,
      );
    }
    if (result.warnings.length > 0) {
      for (const w of result.warnings) console.warn(`  ! ${w}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "itens") {
  const { parseItemImportJson, MAX_ITEMS_PER_API_BATCH } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/item-import.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseItemImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const suspicious = new Set();
    let treasures = 0;
    for (const it of result.items) {
      if (it.type === "tesouro") treasures += 1;
      for (const h of findSuspiciousHyphens(it.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(it.completeDescription)) suspicious.add(h);
    }

    const overBatch = result.items.length > MAX_ITEMS_PER_API_BATCH;
    if (overBatch) hasFailure = true;

    grandTotal += result.items.length;
    console.log(
      `${overBatch ? "WARN" : "OK"} ${rel}: ${result.items.length} itens (${treasures} tesouros) | avisos: ${result.warnings.length} | hifens suspeitos: ${suspicious.size}`,
    );
    if (overBatch) {
      console.error(
        `  ! Excede limite de ${MAX_ITEMS_PER_API_BATCH} itens por lote da API.`,
      );
    }
    if (result.warnings.length > 0) {
      for (const w of result.warnings) console.warn(`  ! ${w}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "tabelas") {
  const { parseTableImportJson, normalizeTableLookupKey } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/tabelas/domain/table-import.ts"),
    ).href
  );
  const { getFormulaMinTotal, getFormulaMaxTotal } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/tabelas/domain/table-engine.ts"),
    ).href
  );

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const result = parseTableImportJson(content);
    const rel = path.relative(REPO_ROOT, file);

    if (!result.ok) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${result.errors.length} erro(s)`);
      for (const err of result.errors.slice(0, 10)) {
        console.error(`  - ${err.message}`);
      }
      continue;
    }

    const namesInFile = new Set(
      result.tables.map((t) => normalizeTableLookupKey(t.name)),
    );
    const rangeIssues = [];
    const unresolvedLinks = [];
    const suspicious = new Set();

    for (const tbl of result.tables) {
      const min = getFormulaMinTotal(tbl.formula);
      const max = getFormulaMaxTotal(tbl.formula);
      if (min !== null && max !== null && tbl.rows.length > 0) {
        const sorted = [...tbl.rows].sort((a, b) => a.rangeMin - b.rangeMin);
        if (sorted[0].rangeMin !== min || sorted[sorted.length - 1].rangeMax !== max) {
          rangeIssues.push(
            `"${tbl.name}" (${tbl.formula}: esperado ${min}–${max}, encontrado ${sorted[0].rangeMin}–${sorted[sorted.length - 1].rangeMax})`,
          );
        }
        for (let i = 1; i < sorted.length; i++) {
          if (sorted[i].rangeMin > sorted[i - 1].rangeMax + 1) {
            rangeIssues.push(
              `"${tbl.name}" possui lacuna entre ${sorted[i - 1].rangeMax} e ${sorted[i].rangeMin}`,
            );
          }
        }
      }

      for (const h of findSuspiciousHyphens(tbl.description)) suspicious.add(h);
      for (const row of tbl.rows) {
        for (const h of findSuspiciousHyphens(row.text)) suspicious.add(h);
        if (row.type === "table" && row.targetTableName) {
          if (!namesInFile.has(normalizeTableLookupKey(row.targetTableName))) {
            unresolvedLinks.push(`"${tbl.name}" -> "${row.targetTableName}"`);
          }
        }
      }
    }

    grandTotal += result.tables.length;
    console.log(
      `OK ${rel}: ${result.tables.length} tabelas | avisos: ${result.warnings.length} | lacunas: ${rangeIssues.length} | links externos: ${unresolvedLinks.length} | hifens suspeitos: ${suspicious.size}`,
    );
    for (const issue of rangeIssues) console.warn(`  ! Faixa: ${issue}`);
    for (const link of unresolvedLinks) {
      console.warn(`  ~ Link fora do lote (OK se já existir no app): ${link}`);
    }
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
} else if (importType === "compendium") {
  const { isCompendiumCategory } = await import(
    pathToFileURL(
      path.resolve(REPO_ROOT, "src/modules/compendium-v2/domain/types.ts"),
    ).href
  );

  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file);
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      hasFailure = true;
      console.error(`FAIL ${rel}: JSON inválido (${error.message})`);
      continue;
    }

    const items = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.items)
        ? parsed.items
        : null;

    if (!items || items.length === 0) {
      hasFailure = true;
      console.error(`FAIL ${rel}: esperado array não vazio ou { "items": [...] }`);
      continue;
    }

    const errors = [];
    const suspicious = new Set();
    items.forEach((item, idx) => {
      if (!item || typeof item !== "object") {
        errors.push(`Item #${idx + 1}: objeto inválido`);
        return;
      }
      if (typeof item.name !== "string" || !item.name.trim()) {
        errors.push(`Item #${idx + 1}: "name" obrigatório`);
      }
      if (item.category !== undefined && !isCompendiumCategory(item.category)) {
        errors.push(`Item #${idx + 1}: "category" inválida (${item.category})`);
      }
      for (const h of findSuspiciousHyphens(item.shortDescription)) suspicious.add(h);
      for (const h of findSuspiciousHyphens(item.completeDescription)) suspicious.add(h);
    });

    if (errors.length > 0) {
      hasFailure = true;
      console.error(`FAIL ${rel}: ${errors.length} erro(s)`);
      for (const e of errors.slice(0, 10)) console.error(`  - ${e}`);
      continue;
    }

    grandTotal += items.length;
    console.log(
      `OK ${rel}: ${items.length} itens | hifens suspeitos: ${suspicious.size}`,
    );
    if (suspicious.size > 0) {
      console.warn(
        `  ~ Revisar hifens: ${Array.from(suspicious).slice(0, 15).join(", ")}`,
      );
    }
  }
}

console.log(`TOTAL VALIDADO (${importType}): ${grandTotal}`);
if (hasFailure) {
  process.exit(1);
}
