import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outputDir = path.join(projectRoot, 'deploy-package');

console.log('================================================================');
console.log('🚀 CREATING OPTIMIZED DEPLOYMENT PACKAGE FOR SERVER UPLOAD 🚀');
console.log('================================================================\n');

// Clean existing deployment package folder
if (fs.existsSync(outputDir)) {
  console.log(`🧹 Cleaning existing output directory: ${outputDir}`);
  fs.rmSync(outputDir, { recursive: true, force: true });
}

fs.mkdirSync(outputDir, { recursive: true });

// 1. Copy build, package configs, env, ecosystem, prisma
const itemsToCopy = [
  'build',
  'package.json',
  'package-lock.json',
  '.env',
  'ecosystem.config.cjs',
  'prisma'
];

let copiedCount = 0;

for (const item of itemsToCopy) {
  const srcPath = path.join(projectRoot, item);
  const destPath = path.join(outputDir, item);

  if (fs.existsSync(srcPath)) {
    const stats = fs.statSync(srcPath);
    if (stats.isDirectory()) {
      fs.cpSync(srcPath, destPath, { recursive: true });
      console.log(`✅ Copied directory : ${item}`);
    } else {
      fs.copyFileSync(srcPath, destPath);
      console.log(`✅ Copied file      : ${item}`);
    }
    copiedCount++;
  } else {
    console.warn(`⚠️ Warning: ${item} was not found at ${srcPath}`);
}
}

// 2. Copy public folder contents (including local section-previews)
const publicSrcPath = path.join(projectRoot, 'public');
const publicDestPath = path.join(outputDir, 'public');
fs.mkdirSync(publicDestPath, { recursive: true });

if (fs.existsSync(publicSrcPath)) {
  const publicItems = fs.readdirSync(publicSrcPath);
  for (const pItem of publicItems) {
    const sPath = path.join(publicSrcPath, pItem);
    const dPath = path.join(publicDestPath, pItem);
    const stats = fs.statSync(sPath);
    if (stats.isDirectory()) {
      fs.cpSync(sPath, dPath, { recursive: true });
      console.log(`✅ Copied public dir: public/${pItem}`);
    } else {
      fs.copyFileSync(sPath, dPath);
      console.log(`✅ Copied public file: public/${pItem}`);
    }
  }
}

// Ensure generated-previews directory exists for runtime AI Studio exports
const generatedPreviewsDir = path.join(publicDestPath, 'generated-previews');
if (!fs.existsSync(generatedPreviewsDir)) {
  fs.mkdirSync(generatedPreviewsDir, { recursive: true });
  console.log(`📁 Created runtime dir: public/generated-previews`);
}

// 3. Create automated deploy-setup.sh script for senior / server admin
const deployScriptPath = path.join(outputDir, 'deploy-setup.sh');
const deployScriptContent = `#!/bin/bash
set -e

echo "========================================================================"
echo "🚀 CLEANING & DEPLOYING FRESH PRIME SECTION HUB PRODUCTION BUILD 🚀"
echo "========================================================================"

echo "🛑 1. Stopping existing PM2 processes to release RAM & ports..."
pm2 stop all || true

echo "🧹 2. Cleaning stale build & prisma cache..."
rm -rf build node_modules/.prisma

if [ -d "deploy-package" ]; then
  echo "📦 Copying extracted files from deploy-package subfolder..."
  cp -r deploy-package/* .
  rm -rf deploy-package
fi

echo "📦 3. Installing production dependencies..."
npm install --production

echo "⚙️ 4. Generating Prisma Client for Linux OS targets..."
npx prisma generate

echo "🔄 5. Reloading PM2 process..."
if pm2 list | grep -q "prime-section-hub-prod"; then
  pm2 restart prime-section-hub-prod --update-env
else
  pm2 start ecosystem.config.cjs --env production
fi

echo "⏳ 6. Waiting 4 seconds for Node server startup..."
sleep 4

echo "🔍 7. Testing server health endpoint (http://localhost:6025/health)..."
if command -v curl >/dev/null 2>&1; then
  HEALTH_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:6025/health || echo "000")
  if [ "$HEALTH_STATUS" -eq 200 ]; then
    echo "✅ SUCCESS: Live Node server is 100% UP and responding with 200 OK!"
  else
    echo "⚠️ WARNING: Health check returned HTTP status: $HEALTH_STATUS"
    echo "📋 Checking recent PM2 log errors:"
    pm2 logs --lines 25 --nostream || true
  fi
else
  echo "ℹ️ curl command not available, skipping HTTP check."
fi

echo "========================================================================"
echo "🎉 DEPLOYMENT COMPLETE! Current PM2 Process Status:"
pm2 status
echo "========================================================================"
`;

fs.writeFileSync(deployScriptPath, deployScriptContent, { mode: 0o755 });
console.log(`📜 Created executable deployment script: deploy-setup.sh`);

console.log('\n----------------------------------------------------------------');
console.log(`🎉 SUCCESS: Optimized deployment package bundled into '${path.basename(outputDir)}' folder!`);
console.log(`📁 Location: ${outputDir}`);
console.log('📦 NOTE: local public/section-previews included in package (no external CDN needed).');
console.log('📦 Server Admin Command: cd /path/to/app && bash deploy-setup.sh');
console.log('================================================================');
