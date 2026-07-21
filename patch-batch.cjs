const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const regex = /if \(rec\.checkOutMethod === "system"\) \{\s+const todayStr = new Date\(\)\.toISOString\(\)\.split\("T"\)\[0\];\s+const rDateStr = rec\.date \|\| rec\.checkOutTime\.split\("T"\)\[0\];\s+if \(rDateStr === todayStr\) \{\s+rec\.checkOutTime = undefined;\s+rec\.checkOutMethod = undefined;\s+rec\.checkOutPhoto = undefined;\s+rec\.checkOutLocation = undefined;\s+rec\.analysis = undefined;\s+changed = true;\s+\}\s+\}\s+\}\s+\}\);/g;

const replacement = `if (rec.checkOutMethod === "system") {
                const todayStr = new Date().toISOString().split("T")[0];
                const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
                if (rDateStr === todayStr) {
                  rec.checkOutTime = undefined;
                  rec.checkOutMethod = undefined;
                  rec.checkOutPhoto = undefined;
                  rec.checkOutLocation = undefined;
                  rec.analysis = undefined;
                  changed = true;
                }
              }
            }

            // Auto-checkout for PAST days OR 4 hours after checkOutStart
            if (rec && rec.checkInTime && !rec.checkOutTime) {
              const todayStr = new Date().toISOString().split("T")[0];
              const rDateStr = rec.date || rec.checkInTime.split("T")[0];
              const ciDate = new Date(rec.checkInTime);
              const isFriday = ciDate.getDay() === 5;
              
              let saConfig = dbCache["superadmin"] || {};
              let pConfig = saConfig.presensiConfig || {};
              const coStart = isFriday ? (pConfig.checkOutStartJumat || "16:30") : (pConfig.checkOutStart || "16:00");
              const targetTimeStr = coStart + ":00";
              const correctDate = new Date(\`\${rDateStr}T\${targetTimeStr}+07:00\`);
              
              const autoCheckOutTime = new Date(correctDate.getTime() + 4 * 60 * 60 * 1000);
              const now = new Date();

              if (rDateStr < todayStr || (rDateStr === todayStr && now.getTime() > autoCheckOutTime.getTime())) {
                rec.checkOutTime = correctDate.toISOString();
                rec.checkOutMethod = "system";
                changed = true;
              }
            }
          });`;

content = content.replace(regex, replacement);

fs.writeFileSync('server.ts', content);
