const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function sanitizeRangeSettings(settings) {
  if (!Array.isArray(settings)) return;
  settings.forEach(s => {
    if (s && s.type === 'range' && typeof s.min === 'number' && typeof s.max === 'number' && typeof s.step === 'number') {
      const min = s.min;
      const step = s.step > 0 ? s.step : 1;
      const diff = s.max - min;
      const rem = diff % step;
      if (rem !== 0) s.max = min + Math.floor(diff / step) * step;
      if (typeof s.default === 'number') {
        const defDiff = s.default - min;
        const defRem = defDiff % step;
        if (defRem !== 0) s.default = min + Math.round(defDiff / step) * step;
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
      if (typeof s.default === 'string' && s.default.trim() === '') delete s.default;
    }
  });
}

function cleanNativeSchema(liquidContent) {
  return liquidContent.replace(/({%\s*schema\s*%})([\s\S]*?)({%\s*endschema\s*%})/gi, (match, open, body, close) => {
    try {
      let parsed = JSON.parse(body.trim());
      delete parsed.target;
      delete parsed.available_if;
      delete parsed.stylesheet;
      delete parsed.javascript;
      sanitizeRangeSettings(parsed.settings);
      sanitizeBlankDefaults(parsed.settings);
      if (Array.isArray(parsed.blocks)) {
        parsed.blocks.forEach(b => {
          if (b && b.settings) {
            sanitizeRangeSettings(b.settings);
            sanitizeBlankDefaults(b.settings);
          }
          if (b && b.name && b.name.length > 25) b.name = b.name.substring(0, 25).trim();
        });
      }
      if (parsed.name && parsed.name.length > 25) parsed.name = parsed.name.substring(0, 25).trim();
      if (!Array.isArray(parsed.presets) || parsed.presets.length === 0) {
        parsed.presets = [{ name: (parsed.name || "Custom Section").substring(0, 25).trim() }];
      } else {
        parsed.presets.forEach(p => {
          if (p && p.name && p.name.length > 25) p.name = p.name.substring(0, 25).trim();
        });
      }
      return `${open}${JSON.stringify(parsed, null, 2)}\n${close}`;
    } catch (e) {
      return match;
    }
  });
}

function getCompiledLiquid(sectionId) {
  const secPath = path.join(process.cwd(), 'sections', sectionId, `${sectionId}.liquid`);
  const cssPath = path.join(process.cwd(), 'sections', sectionId, `${sectionId}.css`);
  const jsPath = path.join(process.cwd(), 'sections', sectionId, `${sectionId}.js`);

  if (!fs.existsSync(secPath)) return null;
  let src = fs.readFileSync(secPath, 'utf8');
  if (fs.existsSync(cssPath)) {
    const css = fs.readFileSync(cssPath, 'utf8').trim();
    if (css) src = `{%- style -%}\n${css}\n{%- endstyle -%}\n` + src;
  }
  if (fs.existsSync(jsPath)) {
    const js = fs.readFileSync(jsPath, 'utf8').trim();
    if (js) {
      const sIdx = src.indexOf('{% schema %}');
      if (sIdx !== -1) {
        src = src.substring(0, sIdx) + `<script>\n${js}\n</script>\n` + src.substring(sIdx);
      } else {
        src += `\n<script>\n${js}\n</script>\n`;
      }
    }
  }
  return cleanNativeSchema(`{%- assign block = section -%}\n` + src);
}

const sleep = (ms) => new Promise(res => setTimeout(res, ms));

async function main() {
  console.log('[Sync All Stores] Starting synchronization of all installed sections across live stores...');
  try {
    const installed = await prisma.installedSection.findMany({ where: { isActive: true } });
    console.log(`[Sync All Stores] Found ${installed.length} active installed section records in DB.`);

    const byShop = new Map();
    installed.forEach(item => {
      if (!byShop.has(item.shop)) byShop.set(item.shop, []);
      byShop.get(item.shop).push(item.sectionId);
    });

    console.log(`[Sync All Stores] Found ${byShop.size} unique stores with installed sections.`);

    let successCount = 0;
    let failCount = 0;
    let skippedCount = 0;

    for (const [shop, sectionIds] of byShop.entries()) {
      console.log(`\n========================================`);
      console.log(`[Store: ${shop}] Processing ${sectionIds.length} sections...`);

      const session = await prisma.session.findFirst({
        where: { shop, isOnline: false },
        orderBy: { expires: 'desc' }
      }) || await prisma.session.findFirst({
        where: { shop },
        orderBy: { expires: 'desc' }
      });

      if (!session || !session.accessToken) {
        console.warn(`[Store: ${shop}] ⚠️ No active session/accessToken found in DB. Skipping.`);
        skippedCount += sectionIds.length;
        continue;
      }

      // Fetch active main theme
      let mainThemeId = null;
      let mainThemeName = '';
      try {
        const themesRes = await fetch(`https://${shop}/admin/api/2026-04/themes.json`, {
          headers: {
            'X-Shopify-Access-Token': session.accessToken,
            'Content-Type': 'application/json'
          }
        });

        if (!themesRes.ok) {
          console.error(`[Store: ${shop}] ❌ Failed to fetch themes (${themesRes.status}): ${await themesRes.text()}`);
          skippedCount += sectionIds.length;
          continue;
        }

        const themesData = await themesRes.json();
        const main = themesData.themes?.find(t => t.role === 'main');
        if (!main) {
          console.warn(`[Store: ${shop}] ⚠️ No main theme found. Skipping.`);
          skippedCount += sectionIds.length;
          continue;
        }
        mainThemeId = main.id;
        mainThemeName = main.name;
        console.log(`[Store: ${shop}] Target Main Theme: "${mainThemeName}" (ID: ${mainThemeId})`);
      } catch (err) {
        console.error(`[Store: ${shop}] ❌ Themes fetch exception:`, err.message);
        skippedCount += sectionIds.length;
        continue;
      }

      // Push each installed section
      for (const sectionId of sectionIds) {
        const code = getCompiledLiquid(sectionId);
        if (!code) {
          console.warn(`  - [${sectionId}] ⚠️ Code not found locally. Skipping.`);
          skippedCount++;
          continue;
        }

        try {
          const putRes = await fetch(`https://${shop}/admin/api/2026-04/themes/${mainThemeId}/assets.json`, {
            method: 'PUT',
            headers: {
              'X-Shopify-Access-Token': session.accessToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              asset: {
                key: `sections/${sectionId}.liquid`,
                value: code
              }
            })
          });

          if (putRes.ok) {
            console.log(`  - [${sectionId}] ✅ Updated on "${mainThemeName}"`);
            successCount++;
          } else {
            const errTxt = await putRes.text();
            console.error(`  - [${sectionId}] ❌ Rejected (${putRes.status}): ${errTxt.substring(0, 100)}`);
            failCount++;
          }
        } catch (pushErr) {
          console.error(`  - [${sectionId}] ❌ Network error: ${pushErr.message}`);
          failCount++;
        }

        // Polite delay (250ms) to respect Shopify API rate limits (2 req/s)
        await sleep(250);
      }
    }

    console.log(`\n========================================`);
    console.log(`[Sync All Stores Complete]`);
    console.log(`  ✅ Successfully updated: ${successCount}`);
    console.log(`  ❌ Failed: ${failCount}`);
    console.log(`  ⚠️ Skipped (no token or code): ${skippedCount}`);
    console.log(`========================================\n`);

  } catch (err) {
    console.error('[Sync All Stores] Fatal Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

main();

