const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /useEffect\(\(\) => \{\s*const unsubShifts = onSnapshot\([\s\S]*?\);\s*return \(\) => unsubShifts\(\);\s*\}, \[\]\);/m;

content = content.replace(regex, '');

const syncDataRegex = /const freshUsers = loadUsers\(\);/;
const syncDataReplacement = `const freshShifts = (() => {
      try {
        const d = localStorage.getItem("mete_wonogiri_jagat_saksana_shifts");
        return d ? JSON.parse(d) : [];
      } catch(e) { return []; }
    })();
    setJagatSaksanaShifts(prev => {
      if (JSON.stringify(prev) !== JSON.stringify(freshShifts)) {
        return freshShifts;
      }
      return prev;
    });

    const freshUsers = loadUsers();`;

content = content.replace(syncDataRegex, syncDataReplacement);

fs.writeFileSync('src/App.tsx', content, 'utf8');
