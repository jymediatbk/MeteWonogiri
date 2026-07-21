const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex1 = /\{!\(isOperator\s*\|\|\s*operatorFeatures\?\.chats\)[\s\S]*?Pemantauan Obrolan<\/span>\s*<\/button>\s*\)\}/;
code = code.replace(regex1, '');

// also remove the content of the tab if it exists
// finding activeSuperTab === "chats"
const regex2 = /\{activeSuperTab === "chats" && \([\s\S]*?Pemantauan Obrolan[\s\S]*?(?:<\/div>\s*<\/div>\s*<\/div>\s*|\n\s*\}\n)\s*\)}/;

fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Removed chat tab button.");
