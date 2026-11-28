import fs from "fs";
const path = "app/routes/app.ai-studio.tsx";
let c = fs.readFileSync(path, "utf8");
c = c.replace(/showToast\("[^"]*Copy deleted![^"]*"\)/g, 'showToast(t("ai_studio.toast_copy_deleted"))');
c = c.replace(/showToast\("[^"]*Section deleted permanently![^"]*"\)/g, 'showToast(t("ai_studio.toast_section_deleted"))');
fs.writeFileSync(path, c);
console.log("Fixed ai-studio toasts");
