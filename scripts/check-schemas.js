import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sectionsDir = path.join(__dirname, '../sections');
const folders = fs.readdirSync(sectionsDir).filter(f => fs.statSync(path.join(sectionsDir, f)).isDirectory());

let totalErrors = 0;

folders.forEach(folder => {
  const liquidFile = path.join(sectionsDir, folder, folder + '.liquid');
  if (!fs.existsSync(liquidFile)) return;
  const content = fs.readFileSync(liquidFile, 'utf8');
  const match = content.match(/{%\s*schema\s*%}([\s\S]*?){%\s*endschema\s*%}/);
  if (!match) return;

  let schema;
  try {
    schema = JSON.parse(match[1]);
  } catch (e) {
    console.error(`JSON Error in ${folder}: ${e.message}`);
    totalErrors++;
    return;
  }

  if (schema.name && schema.name.length > 25) {
    console.error(`[${folder}] Schema name "${schema.name}" is > 25 chars (${schema.name.length})`);
    totalErrors++;
  }

  function validateSettings(settings, prefix) {
    (settings || []).forEach(s => {
      if (s.type === 'header') {
        if (s.content && s.content.length > 50) {
          console.error(`[${folder}] ${prefix}: header content "${s.content}" is > 50 chars (${s.content.length})`);
          totalErrors++;
        }
      }
      if (s.label && s.label.length > 50) {
        console.error(`[${folder}] ${prefix} '${s.id || s.content}': label "${s.label}" is > 50 chars (${s.label.length})`);
        totalErrors++;
      }
      if (s.options && Array.isArray(s.options)) {
        s.options.forEach(opt => {
          if (opt.label && opt.label.length > 50) {
            console.error(`[${folder}] ${prefix} '${s.id}' option label "${opt.label}" is > 50 chars (${opt.label.length})`);
            totalErrors++;
          }
        });
      }
      if (s.type === 'url') {
        if (s.default !== undefined && s.default !== '') {
          console.error(`[${folder}] ${prefix} '${s.id}': url setting cannot have default property "${s.default}" (forbidden by Shopify)`);
          totalErrors++;
        }
      }
      if (s.type === 'text' || s.type === 'textarea') {
        if (s.default === '') {
          console.error(`[${folder}] ${prefix} '${s.id}': default is empty string "" (forbidden by Shopify)`);
          totalErrors++;
        }
      }
      if (s.type === 'range') {
        const min = s.min !== undefined ? s.min : 0;
        const max = s.max;
        const step = s.step !== undefined ? s.step : 1;
        const def = s.default !== undefined ? s.default : min;

        const rangeDiff = max - min;
        const numSteps = rangeDiff / step;
        if (numSteps < 3) {
          console.error(`[${folder}] ${prefix} '${s.id}': range has only ${numSteps} step(s) (Shopify requires at least 3 steps: (max - min) / step >= 3)`);
          totalErrors++;
        }
        if (rangeDiff % step !== 0) {
          console.error(`[${folder}] ${prefix} '${s.id}': step ${step} does not divide range (${max} - ${min} = ${rangeDiff})`);
          totalErrors++;
        }
        const defaultDiff = def - min;
        if (defaultDiff % step !== 0) {
          console.error(`[${folder}] ${prefix} '${s.id}': default ${def} is not a valid step from min ${min} (diff=${defaultDiff}, step=${step})`);
          totalErrors++;
        }
      }
    });
  }

  validateSettings(schema.settings, 'setting');
  (schema.blocks || []).forEach(b => {
    if (b.name && b.name.length > 25) {
      console.error(`[${folder}] Block name "${b.name}" is > 25 chars (${b.name.length})`);
      totalErrors++;
    }
    validateSettings(b.settings, `block ${b.type} setting`);
  });
});

console.log(`\nValidation complete. Total errors: ${totalErrors}`);
