import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const sectionsDir = path.join(rootDir, 'sections');
const extensionBlocksDir = path.join(rootDir, 'extensions/theme-sections/blocks');
const extensionAssetsDir = path.join(rootDir, 'extensions/theme-sections/assets');
const sectionsTsPath = path.join(rootDir, 'app/data/sections.ts');
const sectionsServerTsPath = path.join(rootDir, 'app/data/sections.server.ts');

function writeIfChanged(filePath, newContent) {
  if (fs.existsSync(filePath)) {
    const existing = fs.readFileSync(filePath, 'utf8');
    if (existing === newContent) return;
  }
  fs.writeFileSync(filePath, newContent, 'utf8');
}

function copyIfChanged(srcPath, destPath) {
  if (fs.existsSync(destPath)) {
    const src = fs.readFileSync(srcPath);
    const dest = fs.readFileSync(destPath);
    if (src.equals(dest)) return;
  }
  fs.copyFileSync(srcPath, destPath);
}

function shortenSchemaLabels(schemaObj) {
  if (Array.isArray(schemaObj)) {
    return schemaObj
      .filter(item => !(item && typeof item === 'object' && item.type === 'header'))
      .map(shortenSchemaLabels);
  } else if (schemaObj !== null && typeof schemaObj === 'object') {
    if (schemaObj.presets !== undefined) delete schemaObj.presets;
    if (schemaObj.name !== undefined && schemaObj.category !== undefined) delete schemaObj.category;
    if (schemaObj.unit !== undefined) delete schemaObj.unit;
    if (schemaObj.step !== undefined && schemaObj.step === 1) delete schemaObj.step;
    if (schemaObj.type === 'checkbox' && schemaObj.default === false) delete schemaObj.default;
    if (schemaObj.type === 'select' && Array.isArray(schemaObj.options) && schemaObj.options.length > 0 && schemaObj.default !== undefined) {
      if (schemaObj.default === schemaObj.options[0].value) delete schemaObj.default;
    }

    if (schemaObj.value !== undefined && schemaObj.label !== undefined && typeof schemaObj.label === 'string') {
      let lbl = schemaObj.label;
      if (lbl === 'Top-Left') lbl = 'TL';
      else if (lbl === 'Top-Center') lbl = 'TC';
      else if (lbl === 'Top-Right') lbl = 'TR';
      else if (lbl === 'Center-Left') lbl = 'CL';
      else if (lbl === 'Center-Center') lbl = 'CC';
      else if (lbl === 'Center-Right') lbl = 'CR';
      else if (lbl === 'Bottom-Left') lbl = 'BL';
      else if (lbl === 'Bottom-Center') lbl = 'BC';
      else if (lbl === 'Bottom-Right') lbl = 'BR';
      else if (lbl === 'Same as Desktop') lbl = 'Same';
      else if (lbl === 'Adapt to first image (Auto)') lbl = 'Adapt';
      else if (lbl === 'Adapt to first image') lbl = 'Adapt';
      else if (lbl === 'Small (500px)') lbl = 'Small';
      else if (lbl === 'Medium (650px)') lbl = 'Medium';
      else if (lbl === 'Large (800px)') lbl = 'Large';
      else if (lbl === 'Custom (Use ranges below)') lbl = 'Custom';
      else if (lbl === 'Custom (Ranges below)') lbl = 'Custom';
      else if (lbl === 'Square (1:1)') lbl = '1:1';
      else if (lbl === 'Portrait (3:4)') lbl = '3:4';
      else if (lbl === 'Portrait (2:3)') lbl = '2:3';
      else if (lbl === 'Landscape (16:9)') lbl = '16:9';
      schemaObj.label = lbl;
    }

    const newObj = {};
    for (const [key, value] of Object.entries(schemaObj)) {
      if (key === 'label' && typeof value === 'string') {
        let label = value;
        const replacements = [
          [/Comparison/gi, 'Comp'],
          [/Columns/gi, 'Cols'],
          [/Image Focal Position/gi, 'Fcl'],
          [/Background Image/gi, 'Img'],
          [/Background Color/gi, 'BG Clr'],
          [/Background/gi, 'BG'],
          [/Color/gi, 'Clr'],
          [/Image/gi, 'Img'],
          [/Heading/gi, 'Hdg'],
          [/Subheading/gi, 'Sub'],
          [/Button/gi, 'Btn'],
          [/Text/gi, 'Txt'],
          [/Position/gi, 'Pos'],
          [/Padding/gi, 'Pad'],
          [/Desktop/gi, 'Desk'],
          [/Mobile/gi, 'Mob'],
          [/Height/gi, 'Hgt'],
          [/Width/gi, 'Wdt'],
          [/Spacing/gi, 'Spc'],
          [/Title/gi, 'Ttl'],
          [/Description/gi, 'Desc'],
          [/Alignment/gi, 'Align'],
          [/Horizontal/gi, 'Horiz'],
          [/Vertical/gi, 'Vert'],
          [/Product/gi, 'Prod'],
          [/Collection/gi, 'Coll'],
          [/Link/gi, 'Lnk'],
          [/Label/gi, 'Lbl'],
          [/Options/gi, 'Opts'],
          [/Layout/gi, 'Lyt'],
          [/Navigation/gi, 'Nav'],
          [/Autoplay/gi, 'Auto'],
          [/Speed/gi, 'Spd'],
          [/Slider/gi, 'Sldr'],
          [/Hover/gi, 'Hvr'],
          [/Animation/gi, 'Anim'],
          [/Showcase/gi, 'Shwc'],
          [/Accordion/gi, 'Acc'],
          [/Template/gi, 'Tmpl'],
          [/Section/gi, 'Sec'],
          [/Settings/gi, 'Sets'],
          [/Traditional/gi, 'Trad'],
          [/Excellence/gi, 'Excel'],
          [/Newsletter/gi, 'News'],
          [/Instagram/gi, 'IG'],
          [/Maximum/gi, 'Max'],
          [/Minimum/gi, 'Min'],
          [/Custom/gi, 'Cust'],
          [/Choose/gi, 'Chs'],
          [/Select/gi, 'Sel'],
          [/Content/gi, 'Cnt'],
          [/Number/gi, 'Num'],
          [/Preview/gi, 'Prv'],
          [/Card/gi, 'Crd'],
          [/Video/gi, 'Vid'],
          [/Arrow/gi, 'Arr'],
          [/Display/gi, 'Dsp'],
          [/Continuous/gi, 'Cont'],
          [/Shimmer/gi, 'Shmr'],
          [/Intensity/gi, 'Int'],
          [/Upload/gi, 'Upl'],
          [/Enable/gi, 'Enbl'],
          [/Roundness/gi, 'Rnd'],
          [/Separators/gi, 'Sep'],
          [/Illustration/gi, 'Illus'],
          [/Decorations/gi, 'Dec'],
          [/Customizable/gi, 'Cust'],
          [/Margin/gi, 'Mgn']
        ];
        for (const [regex, replacement] of replacements) {
          label = label.replace(regex, replacement);
        }
        newObj[key] = label;
      } else if (key === 'info') {
        if (schemaObj && schemaObj.type === 'image_picker') {
          newObj[key] = value;
        } else {
          continue;
        }
      } else if (key === 'placeholder') {
        continue;
      } else {
        newObj[key] = shortenSchemaLabels(value);
      }
    }
    return newObj;
  }
  return schemaObj;
}

function minifyContent(content) {
  let schema = '';
  let mainBody = content.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
    try {
      let parsed = JSON.parse(body.trim());
      parsed.target = "section";
      delete parsed.blocks;
      delete parsed.presets;
      delete parsed.available_if;
      delete parsed.templates;
      delete parsed.tag;
      parsed = shortenSchemaLabels(parsed);
      schema = `${open}${JSON.stringify(parsed)}${close}`;
    } catch (e) {
      schema = `${open}${body.replace(/\s+/g, ' ').trim()}${close}`;
    }
    return '___SCHEMA_PLACEHOLDER___';
  });

  mainBody = mainBody.replace(/\{%-?\s*comment\s*-?%\}([\s\S]*?)\{%-?\s*endcomment\s*-?%\}/gi, '');
  mainBody = mainBody.replace(/<!--[\s\S]*?-->/g, '');

  mainBody = mainBody.replace(/(<style>|{%-?\s*style\s*-?%})([\s\S]*?)(<\/style>|{%-?\s*endstyle\s*-?%})/gi, (match, open, body, close) => {
    let css = body.replace(/\/\*[\s\S]*?\*\//g, '');
    css = css.replace(/\s+/g, ' ');
    css = css.replace(/\s*([{};:,])\s*/g, '$1');
    return `${open}${css.trim()}${close}`;
  });

  mainBody = mainBody.replace(/(<script>)([\s\S]*?)(<\/script>)/gi, (match, open, body, close) => {
    let js = body.replace(/\/\*[\s\S]*?\*\//g, '');
    js = js.split('\n')
      .map(line => {
        let t = line.trim();
        if (t.startsWith('//')) return '';
        return t;
      })
      .filter(line => line.length > 0)
      .join(' ');
    return `${open}${js}${close}`;
  });

  mainBody = mainBody.replace(/\s+/g, ' ');
  mainBody = mainBody.replace(/>\s+</g, '><');
  mainBody = mainBody.replace(/%}\s+{%/g, '%}{%');
  mainBody = mainBody.replace(/%}\s+</g, '%}<');
  mainBody = mainBody.replace(/>\s+{%/g, '>{%');
  mainBody = mainBody.replace(/%}\s+{{/g, '%}{{');
  mainBody = mainBody.replace(/}}\s+{%/g, '}}{%');
  mainBody = mainBody.replace(/}}\s+</g, '}}<');
  mainBody = mainBody.replace(/>\s+{{/g, '>{{');
  mainBody = mainBody.replace(/}}\s+{{/g, '}}{{');

  mainBody = mainBody.replace(/({%-?\s*[\s\S]*?\s*-?%})/g, (tag) => {
    let min = tag.replace(/\s+/g, ' ');
    min = min.replace(/\s*\|\s*/g, '|');
    min = min.replace(/\s*==\s*/g, '==');
    min = min.replace(/\s*!=\s*/g, '!=');
    min = min.replace(/\s+(-?%})/g, '$1');
    return min;
  });

  mainBody = mainBody.replace(/({{-?\s*[\s\S]*?\s*-?}})/g, (expr) => {
    let min = expr.replace(/\s+/g, ' ');
    min = min.replace(/\s*\|\s*/g, '|');
    min = min.replace(/\s*:\s*/g, ':');
    min = min.replace(/\s*,\s*/g, ',');
    min = min.replace(/({{-?)\s+/g, '$1').replace(/\s+(-?}})/g, '$1');
    return min;
  });

  mainBody = mainBody.replace(/\{%-/g, '{%').replace(/-%\}/g, '%}');
  mainBody = mainBody.replace(/\{\{-/g, '{{').replace(/-\}\}/g, '}}');

  let finalContent = mainBody.replace('___SCHEMA_PLACEHOLDER___', '\n\n' + schema).trim();
  finalContent = finalContent
    .replace(/(<style>|{%-?\s*style\s*-?%})/gi, '\n$1\n')
    .replace(/(<\/style>|{%-?\s*endstyle\s*-?%})/gi, '\n$1\n')
    .replace(/(<script>)/gi, '\n$1\n')
    .replace(/(<\/script>)/gi, '\n$1\n')
    .replace(/({%\s*schema\s*%})/gi, '\n$1\n')
    .replace(/({%\s*endschema\s*%})/gi, '\n$1\n');
  return finalContent;
}

function sanitizeSectionCss(cssContent, folderName) {
  if (!cssContent || typeof cssContent !== 'string') return '';
  let cleaned = cssContent;

  // 1. Strip unsafe global html / body selectors: html, body { ... }, body { ... }, html { ... }
  const globalHtmlBodyRegex = /(?:^|\})\s*(?:html\s*,\s*body|body\s*,\s*html|html|body)\s*\{[^}]*\}/gi;
  if (globalHtmlBodyRegex.test(cleaned)) {
    console.warn(`[CSS Sanitizer] Stripped unsafe global html/body rule from: ${folderName}`);
    cleaned = cleaned.replace(globalHtmlBodyRegex, '');
  }

  // 2. Strip destructive parent/sibling combinator rules like *:has(> .my-section)
  const violentHasRegex = /\*:has\([^)]*\)[^{]*\{[^}]*\}/gi;
  if (violentHasRegex.test(cleaned)) {
    console.warn(`[CSS Sanitizer] Stripped unsafe *:has() parent rule from: ${folderName}`);
    cleaned = cleaned.replace(violentHasRegex, '');
  }

  return cleaned.trim();
}

function sanitizeRangeSettings(settings) {
  if (!Array.isArray(settings)) return;
  settings.forEach(s => {
    if (s && s.type === 'range' && typeof s.min === 'number' && typeof s.max === 'number' && typeof s.step === 'number') {
      const min = s.min;
      const step = s.step > 0 ? s.step : 1;
      const diff = s.max - min;
      const rem = diff % step;
      if (rem !== 0) {
        s.max = min + Math.floor(diff / step) * step;
      }
      if (typeof s.default === 'number') {
        const defDiff = s.default - min;
        const defRem = defDiff % step;
        if (defRem !== 0) {
          s.default = min + Math.round(defDiff / step) * step;
        }
        if (s.default > s.max) s.default = s.max;
        if (s.default < s.min) s.default = s.min;
      }
    }
  });
}

function sanitizeBlankDefaults(settings) {
  if (!Array.isArray(settings)) return;
  settings.forEach(s => {
    if (s && typeof s === 'object') {
      if (typeof s.default === 'string' && s.default.trim() === '') {
        delete s.default;
      }
    }
  });
}

function parseJsonSafely(jsonString) {
  try {
    return JSON.parse(jsonString.trim());
  } catch (initialErr) {
    let cleaned = '';
    let inString = false;
    let escape = false;
    for (let i = 0; i < jsonString.length; i++) {
      const c = jsonString[i];
      if (c === '"' && !escape) {
        inString = !inString;
        cleaned += c;
      } else if (inString && c === '\n') {
        cleaned += '\\n';
      } else if (inString && c === '\r') {
        cleaned += '\\r';
      } else if (inString && c === '\t') {
        cleaned += '\\t';
      } else {
        cleaned += c;
      }
      escape = (c === '\\' && !escape);
    }
    return JSON.parse(cleaned.trim());
  }
}

function cleanNativeSchema(liquidContent) {
  return liquidContent.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
    try {
      let parsed = parseJsonSafely(body);
      if (parsed.target !== undefined) delete parsed.target;
      if (parsed.available_if !== undefined) delete parsed.available_if;
      if (parsed.stylesheet !== undefined) delete parsed.stylesheet;
      if (parsed.javascript !== undefined) delete parsed.javascript;

      sanitizeRangeSettings(parsed.settings);
      sanitizeBlankDefaults(parsed.settings);
      if (Array.isArray(parsed.blocks)) {
        parsed.blocks.forEach(b => {
          if (b && b.settings) {
            sanitizeRangeSettings(b.settings);
            sanitizeBlankDefaults(b.settings);
          }
          if (b && b.name && b.name.length > 25) {
            b.name = b.name.substring(0, 25).trim();
          }
        });
      }

      if (parsed.name && parsed.name.length > 25) {
        parsed.name = parsed.name.substring(0, 25).trim();
      }

      if (!parsed.presets || parsed.presets.length === 0) {
        parsed.presets = [{
          name: (parsed.name || "Custom Section").substring(0, 25).trim(),
          category: "Custom Sections"
        }];
      } else if (Array.isArray(parsed.presets)) {
        parsed.presets.forEach((p) => {
          if (p && p.name && p.name.length > 25) {
            p.name = p.name.substring(0, 25).trim();
          }
        });
      }
      return `${open}${JSON.stringify(parsed)}${close}`;
    } catch (e) {
      console.error("Failed to parse schema for native section cleanup:", e);
      return match;
    }
  });
}

function compile() {
  const folders = fs.readdirSync(sectionsDir).filter(f => fs.statSync(path.join(sectionsDir, f)).isDirectory());
  let sectionsTsContent = fs.readFileSync(sectionsTsPath, 'utf8');
  let sectionsServerTsContent = fs.existsSync(sectionsServerTsPath) ? fs.readFileSync(sectionsServerTsPath, 'utf8') : '';

  const idToLiquidMap = {};

  folders.forEach(folder => {
    const sectionFolder = path.join(sectionsDir, folder);
    const liquidFile = path.join(sectionFolder, `${folder}.liquid`);

    if (!fs.existsSync(liquidFile)) return;

    const originalLiquid = fs.readFileSync(liquidFile, 'utf8');
    const constantName = folder.toUpperCase().replace(/-/g, '_');

    let isNativeSection = true;
    const idMatch = new RegExp(`id:\\s*["']${folder}["']`).exec(sectionsTsContent);
    if (idMatch) {
      const startIndex = idMatch.index;
      const nextBraceIndex = sectionsTsContent.indexOf('},', startIndex);
      if (nextBraceIndex !== -1) {
        const sectionObjectStr = sectionsTsContent.substring(startIndex, nextBraceIndex);
        const extBlockMatch = /extensionBlock:\s*["']([^"']+)["']/.exec(sectionObjectStr);
        if (extBlockMatch && extBlockMatch[1]) {
          isNativeSection = false;
        }
      }
    }

    const destLiquid = path.join(extensionBlocksDir, `${folder}.liquid`);
    const extCssName = folder === 'fully-customizable-reels-section' ? 'fully-customizable-reels.css' : `${folder}.css`;
    const extJsName = folder === 'fully-customizable-reels-section' ? 'fully-customizable-reels.js' : `${folder}.js`;
    const destCss = path.join(extensionAssetsDir, extCssName);
    const destJs = path.join(extensionAssetsDir, extJsName);

    let finalCompiledLiquid = '';

    if (isNativeSection) {
      if (fs.existsSync(destLiquid)) fs.unlinkSync(destLiquid);
      if (fs.existsSync(destCss)) fs.unlinkSync(destCss);
      if (fs.existsSync(destJs)) fs.unlinkSync(destJs);

      let inlinedLiquid = `{%- assign block = section -%}\n` + originalLiquid;

      // Sanitize any existing style tags in original liquid
      inlinedLiquid = inlinedLiquid.replace(/(<style>|{%-?\s*style\s*-?%})([\s\S]*?)(<\/style>|{%-?\s*endstyle\s*-?%})/gi, (m, open, body, close) => {
        return `${open}\n${sanitizeSectionCss(body, folder)}\n${close}`;
      });

      const cssFile = path.join(sectionFolder, `${folder}.css`);
      if (fs.existsSync(cssFile)) {
        let cssContent = fs.readFileSync(cssFile, 'utf8').trim();
        cssContent = sanitizeSectionCss(cssContent, folder);
        if (cssContent) {
          inlinedLiquid = `{%- style -%}\n${cssContent}\n{%- endstyle -%}\n` + inlinedLiquid;
        }
      }

      const jsFile = path.join(sectionFolder, `${folder}.js`);
      if (fs.existsSync(jsFile)) {
        const jsContent = fs.readFileSync(jsFile, 'utf8').trim();
        if (jsContent) {
          const schemaIndex = inlinedLiquid.indexOf('{% schema %}');
          if (schemaIndex !== -1) {
            inlinedLiquid = inlinedLiquid.substring(0, schemaIndex) + `<script>\n${jsContent}\n</script>\n` + inlinedLiquid.substring(schemaIndex);
          } else {
            inlinedLiquid = inlinedLiquid + `\n<script>\n${jsContent}\n</script>\n`;
          }
        }
      }

      finalCompiledLiquid = cleanNativeSchema(inlinedLiquid);
    } else {
      const minifiedLiquid = minifyContent(originalLiquid);
      writeIfChanged(destLiquid, minifiedLiquid);

      const cssFile = path.join(sectionFolder, `${folder}.css`);
      if (fs.existsSync(cssFile)) {
        const cssContent = sanitizeSectionCss(fs.readFileSync(cssFile, 'utf8'), folder);
        writeIfChanged(destCss, cssContent);
      }
      const jsFile = path.join(sectionFolder, `${folder}.js`);
      if (fs.existsSync(jsFile)) {
        copyIfChanged(jsFile, destJs);
      }

      finalCompiledLiquid = originalLiquid;
    }

    idToLiquidMap[folder] = {
      constantName,
      liquidCode: finalCompiledLiquid,
    };

    // Ensure section exists in lightweight metadata array
    if (!idMatch) {
      let sectionName = folder.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      let category = 'hero';
      let description = `A custom ${sectionName} section for your store.`;

      const schemaMatch = /({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/i.exec(originalLiquid);
      if (schemaMatch && schemaMatch[2]) {
        try {
          const parsed = JSON.parse(schemaMatch[2].trim());
          if (parsed.name) sectionName = parsed.name;
          if (parsed.presets && parsed.presets[0] && parsed.presets[0].category) {
            const catLower = parsed.presets[0].category.toLowerCase();
            if (catLower.includes('hero') || catLower.includes('banner')) category = 'hero';
            else if (catLower.includes('slider') || catLower.includes('carousel')) category = 'slider';
            else if (catLower.includes('gallery') || catLower.includes('grid') || catLower.includes('lookbook')) category = 'gallery';
            else if (catLower.includes('countdown') || catLower.includes('timer') || catLower.includes('sale')) category = 'countdown';
            else if (catLower.includes('testimonial') || catLower.includes('review')) category = 'testimonials';
            else if (catLower.includes('reel') || catLower.includes('video') || catLower.includes('instagram')) category = 'reels';
            else if (catLower.includes('feature')) category = 'features';
            else if (catLower.includes('trust') || catLower.includes('badge')) category = 'trust';
            else if (catLower.includes('newsletter')) category = 'newsletter';
          }
        } catch (_) {}
      }

      let previewImgStr = `\`\${CDN_BASE_URL}/${folder}/${folder}.png\``;

      const newSectionObj = `  {
    id: "${folder}",
    name: "${sectionName}",
    description: "${description}",
    category: "${category}",
    price: 0,
    tier: "free",
    tags: ["new", "${category}", "free"],
    liquidFile: "${folder}.liquid",
    extensionBlock: undefined,
    previewImage: ${previewImgStr},
  },
`;

      const categoryOrderMarker = 'const categoryOrder: SectionCategory[] = [';
      let insertTargetIndex = sectionsTsContent.indexOf(categoryOrderMarker);
      if (insertTargetIndex !== -1) {
        insertTargetIndex = sectionsTsContent.lastIndexOf('];', insertTargetIndex);
        if (insertTargetIndex !== -1) {
          let beforeContent = sectionsTsContent.substring(0, insertTargetIndex).trimEnd();
          if (!beforeContent.endsWith(',')) beforeContent += ',\n';
          else beforeContent += '\n';
          sectionsTsContent = beforeContent + newSectionObj + sectionsTsContent.substring(insertTargetIndex);
        }
      }
    }
  });

  // Rebuild server-only sections.server.ts
  const constDefs = Object.entries(idToLiquidMap)
    .map(([folder, item]) => {
      const escaped = item.liquidCode
        .replace(/\\/g, '\\\\')
        .replace(/`/g, '\\`')
        .replace(/\$/g, () => '\\$');
      return `const ${item.constantName} = \`${escaped}\`;`;
    })
    .join('\n\n');

  const mapEntries = Object.entries(idToLiquidMap)
    .map(([folder, item]) => `  "${folder}": ${item.constantName},`)
    .join('\n');

  const updatedSectionsServerTs = `/**
 * Server-only section liquid templates.
 * Separated from client metadata to reduce client bundle size by >1 MB.
 */

${constDefs}

export const SECTION_LIQUID_MAP: Record<string, string> = {
${mapEntries}
};

export function getSectionLiquidCode(sectionId: string): string {
  return SECTION_LIQUID_MAP[sectionId] || "";
}
`;

  writeIfChanged(sectionsTsPath, sectionsTsContent);
  writeIfChanged(sectionsServerTsPath, updatedSectionsServerTs);
  console.log('\nCompilation completed successfully!');
}

compile();
