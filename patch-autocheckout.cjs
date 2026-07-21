const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const regex = /\/\/ Auto-checkout for PAST days\s+if \(rec && rec\.checkInTime && !rec\.checkOutTime\) \{\s+const todayStr = new Date\(\)\.toISOString\(\)\.split\("T"\)\[0\];\s+const rDateStr = rec\.date \|\| rec\.checkInTime\.split\("T"\)\[0\];\s+if \(rDateStr < todayStr\) \{\s+const ciDate = new Date\(rec\.checkInTime\);\s+const isFriday = ciDate\.getDay\(\) === 5;\s+const targetTimeStr = isFriday \? "16:30:00" : "16:00:00";\s+const correctDate = new Date\(\`\$\{rDateStr\}T\$\{targetTimeStr\}\+07:00\`\);\s+rec\.checkOutTime = correctDate\.toISOString\(\);\s+rec\.checkOutMethod = "system";\s+changed = true;\s+\}\s+\}/g;

const replacement = `// Auto-checkout for PAST days OR 4 hours after checkOutStart
          if (rec && rec.checkInTime && !rec.checkOutTime) {
            const todayStr = new Date().toISOString().split("T")[0];
            const rDateStr = rec.date || rec.checkInTime.split("T")[0];
            const ciDate = new Date(rec.checkInTime);
            const isFriday = ciDate.getDay() === 5;
            
            // Read superadmin config for exact hours if needed, but defaults are fine
            let saConfig = dbCache["superadmin"] || {};
            let pConfig = saConfig.presensiConfig || {};
            const coStart = isFriday ? (pConfig.checkOutStartJumat || "16:30") : (pConfig.checkOutStart || "16:00");
            const targetTimeStr = coStart + ":00";
            const correctDate = new Date(\`\${rDateStr}T\${targetTimeStr}+07:00\`);
            
            // 4 hours after checkOutStart
            const autoCheckOutTime = new Date(correctDate.getTime() + 4 * 60 * 60 * 1000);
            const now = new Date();

            if (rDateStr < todayStr || (rDateStr === todayStr && now.getTime() > autoCheckOutTime.getTime())) {
              rec.checkOutTime = correctDate.toISOString();
              rec.checkOutMethod = "system";
              changed = true;
            }
          }`;

content = content.replace(regex, replacement);

fs.writeFileSync('server.ts', content);
