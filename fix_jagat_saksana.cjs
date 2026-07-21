const fs = require('fs');
let content = fs.readFileSync('src/components/JagatSaksanaPanel.tsx', 'utf8');

const regex = /const unsubShifts = onSnapshot\(collection\(db, "jagat_saksana_shifts"\), \(snapshot\) => \{[\s\S]*?\}\);\s*/;
content = content.replace(regex, '');

content = content.replace('unsubShifts();', '');

fs.writeFileSync('src/components/JagatSaksanaPanel.tsx', content, 'utf8');
