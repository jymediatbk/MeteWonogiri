const fs = require('fs');
let serverCode = fs.readFileSync('server.ts', 'utf8');

const regex = /const filePath = path\.join\(DATA_DIR, `\$\{safeCollection\}\.json`\);\s*const jsonData = JSON\.stringify\(dataToSave \|\| null, null, 2\);\s*fs\.writeFileSync\(filePath, jsonData, "utf8"\);\s*\/\/ Update GCS Backup Master[\s\S]*?dbCache\[safeCollection\] = dataToSave \|\| null;\s*\}/;

const replacement = `const oldData = dbCache[safeCollection];
      const preventHardDeleteCollections = ["chats", "reports", "gallery_photos", "arsip", "arsip_links", "logs", "presensi_records"];
      // Update memory cache BEFORE saving to file
      if (Array.isArray(dataToSave) && Array.isArray(oldData) && preventHardDeleteCollections.includes(safeCollection)) {
          // Merge arrays to prevent race condition data loss
          const map = new Map(oldData.map(item => [item.id, item]));
          dataToSave.forEach(item => {
              if (item && item.id) {
                  const existing = map.get(item.id);
                  if (existing) {
                      const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
                      const incomingTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
                      if (incomingTime >= existingTime) {
                          map.set(item.id, item);
                      }
                  } else {
                      map.set(item.id, item);
                  }
              }
          });
          dataToSave = Array.from(map.values());
          dbCache[safeCollection] = dataToSave;
      } else {
          dbCache[safeCollection] = dataToSave || null;
      }

      const filePath = path.join(DATA_DIR, \`\${safeCollection}.json\`);
      const jsonData = JSON.stringify(dataToSave || null, null, 2);
      fs.writeFileSync(filePath, jsonData, "utf8");
      
      // Update GCS Backup Master
      if (bucketName && bucketName.trim() !== "" && bucketName !== "4sekawan") {
        try {
          const bucket = storage.bucket(bucketName);
          const backupPath = \`backups/\${safeCollection}.json\`;
          const file = bucket.file(backupPath);
          await file.save(jsonData, {
            resumable: false,
            metadata: { contentType: "application/json" }
          });
          console.log(\`[GCS Backup] Collection '\${safeCollection}' backed up to GCS.\`);
        } catch (e) {
          console.error(\`[GCS Backup] Failed to back up '\${safeCollection}' to GCS:\`, e);
        }
      }`;

serverCode = serverCode.replace(regex, replacement);
fs.writeFileSync('server.ts', serverCode, 'utf8');
