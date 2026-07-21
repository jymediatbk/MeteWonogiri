const fs = require('fs');
const { execSync } = require('child_process');

async function run() {
  const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
  const bucket = config.storageBucket;
  const dates = ['2026-06-25', '2026-06-26', '2026-06-27', '2026-06-28', '2026-06-29', '2026-06-30'];
  
  const recordsMap = {}; // key: "YYYY-MM-DD_userId" -> PresensiRecord
  
  for (const date of dates) {
    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?prefix=Umum/Umum_GCS/Presensi/${date}/`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.items) continue;
    
    for (const item of data.items) {
      if (item.name.includes('/thumb_')) continue;
      
      const fileRes = await fetch(`https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(item.name)}`);
      const fileData = await fileRes.json();
      const token = fileData.downloadTokens || fileData.metadata?.firebaseStorageDownloadTokens;
      
      const parts = item.name.split('/');
      const filename = parts[parts.length - 1];
      // filename: presensi_datang_user_40ppzng4s_1782352786855_1782352786856.jpeg
      const m = filename.match(/presensi_(datang|pulang)_(user_[a-z0-9]+)_(\d+)_/i);
      if (!m) continue;
      
      const type = m[1]; // datang or pulang
      const userId = m[2].replace('user_', 'user-');
      const timestamp = parseInt(m[3], 10);
      
      const key = `${date}_${userId}`;
      if (!recordsMap[key]) {
        recordsMap[key] = {
          id: `presensi_${timestamp}_${userId}`,
          userId: userId,
          date: date,
          status: "Hadir",
          checkInMethod: "selfie",
          checkOutMethod: "selfie",
        };
      }
      
      // Extract coordinates from filename if present
      let lat = null;
      let lng = null;
      const decodedFilename = decodeURIComponent(filename).toLowerCase();
      const latLngMatch = decodedFilename.match(/lat(?:itude)?_(-?\d+\.\d+)_lng(?:itude)?_(-?\d+\.\d+)/i);
      if (latLngMatch) {
        lat = parseFloat(latLngMatch[1]);
        lng = parseFloat(latLngMatch[2]);
      } else {
        const genericMatch = decodedFilename.match(/_(-?\d+\.\d+)_(\d+\.\d+)(?:_|\.)/);
        if (genericMatch) {
          const val1 = parseFloat(genericMatch[1]);
          const val2 = parseFloat(genericMatch[2]);
          if (val1 >= -15 && val1 <= 10 && val2 >= 90 && val2 <= 145) {
            lat = val1;
            lng = val2;
          }
        }
      }

      const photoUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(item.name)}?alt=media&token=${token}`;
      const isoTime = new Date(timestamp).toISOString();
      
      if (type.toLowerCase() === 'datang') {
        recordsMap[key].checkInTime = isoTime;
        recordsMap[key].checkInPhoto = photoUrl;
        if (lat !== null && lng !== null) {
          recordsMap[key].checkInLocation = { lat, lng };
        }
      } else if (type.toLowerCase() === 'pulang') {
        recordsMap[key].checkOutTime = isoTime;
        recordsMap[key].checkOutPhoto = photoUrl;
        if (lat !== null && lng !== null) {
          recordsMap[key].checkOutLocation = { lat, lng };
        }
      }
    }
  }
  
  const recovered = Object.values(recordsMap);
  console.log(`Recovered ${recovered.length} records.`);
  
  // Merge with existing
  const existingPath = 'data/presensi_records.json';
  let existing = [];
  if (fs.existsSync(existingPath)) {
    existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
  }
  
  const existingIds = new Set(existing.map(r => r.id));
  let added = 0;
  for (const rec of recovered) {
    if (!existingIds.has(rec.id)) {
      existing.push(rec);
      added++;
    }
  }
  
  fs.writeFileSync(existingPath, JSON.stringify(existing, null, 2));
  console.log(`Added ${added} new records to ${existingPath}`);
  
  // Sync to Firestore immediately via local POST
  const syncRes = await fetch("http://localhost:3000/api/db/sync?collection=presensi_records", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: existing })
  });
  console.log('Sync response:', await syncRes.text());
}
run().catch(console.error);
