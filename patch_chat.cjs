const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex = /\{\(!isOperator \|\| operatorFeatures\?\.chats\) && \([\s\S]*?Pemantauan Obrolan<\/span>\s*<\/button>\s*\)\}/;
if (regex.test(code)) {
    code = code.replace(regex, '');
    fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
    console.log("Removed chat button");
} else {
    console.log("regex not matched for chat button");
}
