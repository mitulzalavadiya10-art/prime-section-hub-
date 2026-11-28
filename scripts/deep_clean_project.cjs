const fs = require("fs");
const path = require("path");

function getAllFiles(dirPath, arrayOfFiles = []) {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  const files = fs.readdirSync(dirPath);
  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (file !== "node_modules" && file !== ".git" && file !== "build" && file !== ".react-router") {
        arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
      }
    } else if (
      fullPath.endsWith(".tsx") ||
      fullPath.endsWith(".ts") ||
      fullPath.endsWith(".jsx") ||
      fullPath.endsWith(".js") ||
      fullPath.endsWith(".json") ||
      fullPath.endsWith(".css")
    ) {
      arrayOfFiles.push(fullPath);
    }
  });
  return arrayOfFiles;
}

const rootDir = path.join(__dirname, "..");
const allFiles = [
  ...getAllFiles(path.join(rootDir, "app")),
  ...getAllFiles(path.join(rootDir, "sections"))
];

let cleanedFiles = 0;

allFiles.forEach((filePath) => {
  let content = fs.readFileSync(filePath, "utf8");
  let originalContent = content;

  // Regex patterns to detect and remove Mojibake / corrupted UTF-8 byte sequences
  // 1. Remove all 'ðŸ...' Mojibake emoji byte strings (e.g. ðŸŽ¯, ðŸ‘‰, ðŸ–Œï¸ , ðŸ“ , ðŸ’¡, etc.)
  content = content.replace(/ðŸ[^\s<>"'{}().,;:a-zA-Z0-9_-]*/g, "");
  
  // 2. Remove 'ï¸' and 'ï' byte variations
  content = content.replace(/ï¸/g, "").replace(/ï/g, "");

  // 3. Remove 'â' Mojibake patterns
  content = content
    .replace(/â€“/g, "-")
    .replace(/â€”/g, " - ")
    .replace(/â€"/g, " - ")
    .replace(/â€¦/g, "...")
    .replace(/â€œ/g, '"')
    .replace(/â€ /g, '"')
    .replace(/â€˜/g, "'")
    .replace(/â€™/g, "'")
    .replace(/â ¯/g, "")
    .replace(/â ®/g, "")
    .replace(/âš /g, "")
    .replace(/Â/g, "");

  // Catch any leftover 'â' byte artifacts
  content = content.replace(/â[^\s<>"'{}().,;:a-zA-Z0-9_-]*/g, "");

  if (content !== originalContent) {
    cleanedFiles++;
    console.log(`Cleaned weird Mojibake characters in: ${path.relative(rootDir, filePath)}`);
    fs.readFileSync;
    fs.writeFileSync(filePath, content, "utf8");
  }
});

console.log(`\nDeep Clean Complete! Scanned ${allFiles.length} files. Cleaned ${cleanedFiles} files.`);
