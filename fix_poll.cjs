const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const regex = /setInterval\(async \(\) => \{\s*try \{\s*const docRef = doc\(dbFirestore, "superadmin", "current_session"\);\s*const docSnap = await getDoc\(docRef\);\s*if \(docSnap\.exists\(\)\) \{\s*const data = docSnap\.data\(\);\s*if \(data\.token !== currentActiveSuperadminToken\) \{\s*console\.log\("\[Superadmin Session\] Detected session update, invalidating local superadmin sessions\.\.\."\);\s*currentActiveSuperadminToken = data\.token;\s*\/\/ Invalidate local sessions that are not the current one\s*for \(const \[t, s\] of Object\.entries\(dbSessions\)\) \{\s*if \(s\.userId === "superadmin" && t !== currentActiveSuperadminToken\) \{\s*delete dbSessions\[t\];\s*\}\s*\}\s*saveSessions\(\);\s*\}\s*\}\s*\} catch \(e\) \{\s*console\.error\("\[Superadmin Session Poll Error\]", e\);\s*\}\s*\}, 5000\);/g;

const replacement = `try {
      const docRef = doc(dbFirestore, "superadmin", "current_session");
      onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.token !== currentActiveSuperadminToken) {
            console.log("[Superadmin Session] Detected session update, invalidating local superadmin sessions...");
            currentActiveSuperadminToken = data.token;
            
            for (const [t, s] of Object.entries(dbSessions)) {
              if (s.userId === "superadmin" && t !== currentActiveSuperadminToken) {
                delete dbSessions[t];
              }
            }
            saveSessions();
          }
        }
      });
    } catch (e) {
      console.error("[Superadmin Session Listener Error]", e);
    }`;

content = content.replace(regex, replacement);
fs.writeFileSync('server.ts', content, 'utf8');
