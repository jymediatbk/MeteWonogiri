const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const regex = /try\s*\{\s*const filePath = path\.join\(DATA_DIR, \`\$\{coll\}\.json\`\);[\s\S]*?\} catch \(fsBootErr: any\) \{/m;

const replacement = `try {
          const filePath = path.join(DATA_DIR, \`\${coll}.json\`);
          getDocs(collection(dbFirestore, coll)).then((querySnapshot) => {
            if (!querySnapshot.empty) {
              const docsList: any[] = [];
              let hasSingleDocType = false;
              let singleDocData: any = null;
              
              querySnapshot.forEach((docSnap) => {
                if (docSnap.exists()) {
                  if (docSnap.id === "doc") {
                    hasSingleDocType = true;
                    singleDocData = docSnap.data();
                  } else {
                    docsList.push(docSnap.data());
                  }
                }
              });
              
              let finalData: any = null;
              if (hasSingleDocType && docsList.length === 0) {
                finalData = singleDocData;
                if (coll === "superadmin") {
                  fs.writeFileSync(filePath, JSON.stringify(finalData, null, 2), "utf8");
                }
              } else {
                finalData = hasSingleDocType ? [singleDocData, ...docsList] : docsList;
                if (coll === "superadmin") {
                  const configObj = finalData.find((item: any) => item && (item.passwordHash !== undefined || item.contactVisibility !== undefined || item.maintenanceMode !== undefined));
                  if (configObj) {
                    finalData = configObj;
                  }
                }
              }

              if (Array.isArray(finalData) && coll !== "deleted_ids") {
                finalData = filterServerDeleted(finalData);
              }
              
              dbCache[coll] = finalData;
              fs.writeFileSync(filePath, JSON.stringify(finalData, null, 2), "utf8");
              
              if (!initialized) {
                initialized = true;
                console.log(\`[Firestore Boot Sync] Collection '\${coll}' synchronized successfully.\`);
                resolve();
              }
            } else {
              if (!initialized) {
                initialized = true;
                console.log(\`[Firestore Boot Recovery] Collection '\${coll}' is empty in Firestore.\`);
                resolve();
              }
            }
          }).catch(err => {
            console.error(\`[Firestore Boot Error] Failed to fetch '\${coll}':\`, err);
            resolve();
          });
        } catch (fsBootErr: any) {`;

content = content.replace(regex, replacement);
fs.writeFileSync('server.ts', content, 'utf8');
