const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
  /\{\/\*\s*Floating Interactive Live Chat Widget & Trigger\s*\*\/\}\s*\{!isSuperadmin &&/g,
  '{/* Floating Interactive Live Chat Widget & Trigger */}\n          {false && !isSuperadmin &&'
);

fs.writeFileSync('src/App.tsx', code, 'utf8');
