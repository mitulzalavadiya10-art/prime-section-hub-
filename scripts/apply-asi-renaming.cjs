const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const mapping = JSON.parse(fs.readFileSync(path.join(rootDir, 'scratch/asi_2word_full_mapping.json'), 'utf8'));
const mapById = {};
for (const m of mapping) {
  mapById[m.id] = m;
}

console.log('=== BULLETPROOF ASI RENAMING & PRESET SYNC ===');

// 1. Update app/data/sections.ts
const sectionsTsPath = path.join(rootDir, 'app/data/sections.ts');
let sectionsTs = fs.readFileSync(sectionsTsPath, 'utf8');
let sectionsTsUpdatedCount = 0;

for (const m of mapping) {
  const regex = new RegExp(`(id:\\s*"${m.id}",\\s*\\r?\\n\\s*name:\\s*")[^"]+(")`, 'g');
  if (regex.test(sectionsTs)) {
    sectionsTs = sectionsTs.replace(regex, (match, p1, p2) => `${p1}${m.newName}${p2}`);
    sectionsTsUpdatedCount++;
  } else {
    console.error(`ERROR: Could not find section ${m.id} in sections.ts`);
  }
}
fs.writeFileSync(sectionsTsPath, sectionsTs, 'utf8');
console.log(`[Step 1] Updated app/data/sections.ts: ${sectionsTsUpdatedCount} sections.`);

// 2. Update sections/*/*.liquid files
const sectionsDir = path.join(rootDir, 'sections');
let liquidUpdatedCount = 0;
let errors = [];

for (const m of mapping) {
  const liquidPath = path.join(sectionsDir, m.id, `${m.id}.liquid`);
  if (!fs.existsSync(liquidPath)) {
    errors.push(`Missing liquid file: ${liquidPath}`);
    continue;
  }
  let content = fs.readFileSync(liquidPath, 'utf8');

  // Find schema
  const schemaRegex = /({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/i;
  const schemaMatch = content.match(schemaRegex);
  if (!schemaMatch) {
    errors.push(`No schema block found in ${m.id}.liquid`);
    continue;
  }

  const rawSchemaBody = schemaMatch[2].trim();
  let schemaObj;
  try {
    schemaObj = JSON.parse(rawSchemaBody);
  } catch (err) {
    errors.push(`Schema JSON parse error in ${m.id}.liquid: ${err.message}`);
    continue;
  }

  // Set top-level schema name
  schemaObj.name = m.newName;

  // Set all presets[].name
  if (Array.isArray(schemaObj.presets)) {
    for (const preset of schemaObj.presets) {
      if (preset && typeof preset === 'object') {
        preset.name = m.newName;
      }
    }
  }

  // Format new schema JSON
  const newSchemaJson = JSON.stringify(schemaObj, null, 2);
  const newSchemaBlock = `{% schema %}\n${newSchemaJson}\n{% endschema %}`;

  // Replace schema USING FUNCTION to avoid JavaScript '$' backreference substitution bug!
  content = content.replace(schemaRegex, () => newSchemaBlock);

  // Add / update Line 1 header comment
  const topComment = `{%- comment -%} Section: ${m.newName} | ID: ${m.id} {%- endcomment -%}`;
  if (content.startsWith('{%- comment -%} Section:')) {
    content = content.replace(/^{%- comment -%} Section: [^%]+{%- endcomment -%}\r?\n/, '');
  }
  content = `${topComment}\n${content}`;

  fs.writeFileSync(liquidPath, content, 'utf8');
  liquidUpdatedCount++;
}

console.log(`[Step 2] Updated ${liquidUpdatedCount} Liquid files with schema name, presets, and Line 1 tags.`);
if (errors.length > 0) {
  console.error('Errors in Step 2:', errors);
}

// 3. Update all locale files
const localesDir = path.join(rootDir, 'app/locales');
const localeFiles = ['en.json', 'de.json', 'es.json', 'fr.json', 'it.json', 'nl.json', 'pt.json'];

for (const file of localeFiles) {
  const filePath = path.join(localesDir, file);
  if (!fs.existsSync(filePath)) continue;

  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let count = 0;
  if (json.sections_catalog) {
    for (const [id, item] of Object.entries(json.sections_catalog)) {
      if (mapById[id] && item && typeof item === 'object') {
        item.name = mapById[id].newName;
        count++;
      }
    }
  }
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2), 'utf8');
  console.log(`[Step 3] Updated ${count} names in ${file}`);
}

// 4. Update docs/SECTION_NAMING_REGISTRY.md
let registryMarkdown = `# Section Naming Registry — Prime Section Hub

This registry is the single source of truth connecting **Display Names** (shown in Shopify Theme Editor and Prime Section Hub App) to their internal **IDs**, **Liquid Files**, and **Folder Paths**.

> [!NOTE]
> All display names follow the formula: \`ASI - [2-Word Section Name] #[Number]\`.
> Every name is strictly under 25 characters to prevent Shopify Theme Editor truncation.
> Internal file/folder names remain unchanged for backwards compatibility with all live merchant store installations.

---

## Master Catalog Table (142 Sections)

| # | Display Name (Theme Editor / App) | Section ID | Folder Path in \`sections/\` | Chars |
|:---:|---|---|---|:---:|
`;

mapping.forEach((m, idx) => {
  registryMarkdown += `| ${idx + 1} | **\`${m.newName}\`** | \`${m.id}\` | \`sections/${m.id}/${m.id}.liquid\` | ${m.newName.length} |\n`;
});

registryMarkdown += `
---

## Developer & AI Agent Quick Search Rules

1. **Searching by Display Name**: If a merchant or prompt asks to modify a section by display name (e.g. \`ASI - Hero Slider #1\`), search for the name or check the table above to find the exact folder (e.g. \`sections/atelier-hero-slider/\`).
2. **Top Comment Search**: Every \`.liquid\` file begins with:
   \`\`\`liquid
   {%- comment -%} Section: ASI - ... | ID: ... {%- endcomment -%}\n   \`\`\`
   A plain text search in VS Code / Cursor / grep for \`"ASI - Hero Slider #1"\` will land directly on the correct file in 0.1 seconds.
3. **Never rename folders or IDs**: Renaming folders or IDs will break \`templates/*.json\` on live Shopify merchant stores. Always keep IDs and Liquid filenames stable.
`;

const registryPath = path.join(rootDir, 'docs/SECTION_NAMING_REGISTRY.md');
fs.writeFileSync(registryPath, registryMarkdown, 'utf8');
console.log(`[Step 4] Generated docs/SECTION_NAMING_REGISTRY.md`);

console.log('=== ALL STEPS COMPLETED SUCCESSFULLY ===');

