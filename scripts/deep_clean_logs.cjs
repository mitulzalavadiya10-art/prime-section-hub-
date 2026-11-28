const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

function cleanLogsInFile(filePath) {
  if (!filePath.match(/\.(tsx|ts|js|jsx)$/)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;
  
  // Replace active console.log and console.warn with comments
  const logRegex = /^([ \t]*)(console\.(log|warn)\s*\()/gm;
  
  content = content.replace(logRegex, '$1// $2');
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Cleaned logs in: ${filePath}`);
  }
}

const appDir = path.join(__dirname, '..', 'app');
console.log(`Scanning for console.log/warn in: ${appDir}`);
walkDir(appDir, cleanLogsInFile);
console.log('Done!');
