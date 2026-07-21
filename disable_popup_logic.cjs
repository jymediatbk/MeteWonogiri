const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
  /if \(!isChatInitialLoadRef\.current\) \{\s*setIsChatPopupOpen\(true\);\s*\}/g,
  'if (!isChatInitialLoadRef.current) {\n          // setIsChatPopupOpen(true); // Popup disabled\n        }'
);

fs.writeFileSync('src/App.tsx', code, 'utf8');
