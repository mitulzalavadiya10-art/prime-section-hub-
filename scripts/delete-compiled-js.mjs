import fs from "fs";
import path from "path";

const appDir = path.resolve("app");

function deleteJsFiles(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      deleteJsFiles(fullPath);
    } else if (file.endsWith(".js") && !file.endsWith(".d.ts")) {
      fs.unlinkSync(fullPath);
    }
  }
}

if (fs.existsSync(appDir)) {
  deleteJsFiles(appDir);
} else {
  console.error("App directory not found!");
}
