const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /\{\/\*\s*Floating Interactive Live Chat Widget & Trigger\s*\*\/\}[\s\S]*?\{\/\*\s*Reset Password Modal Overlay\s*\*\/\}/;

code = code.replace(regex, '{/* Reset Password Modal Overlay */}');

fs.writeFileSync('src/App.tsx', code, 'utf8');
