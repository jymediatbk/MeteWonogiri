const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'data', 'reports.json');
const raw = fs.readFileSync(filePath, 'utf8');
const reports = JSON.parse(raw);

console.log("Total reports:", reports.length);

const jsReports = reports.filter(r => r.authorRole === 'Jagat saksana' && !r._deleted);
console.log("Jagat saksana reports:", jsReports.length);

const byUserAndDate = {};
for (const r of jsReports) {
  const key = `${r.authorName}|${r.tanggal}|${r.judul}`;
  if (!byUserAndDate[key]) {
    byUserAndDate[key] = [];
  }
  byUserAndDate[key].push(r);
}

let toDelete = [];
for (const [key, list] of Object.entries(byUserAndDate)) {
  if (list.length > 1) {
    console.log(`Key ${key} has ${list.length} duplicates.`);
    // Keep one, mark rest as deleted
    list.sort((a, b) => a.id.localeCompare(b.id)); // sort by ID just to be deterministic
    for (let i = 1; i < list.length; i++) {
      toDelete.push(list[i].id);
    }
  }
}

console.log(`Found ${toDelete.length} anomalies to delete.`);

// Check for anomalous exact same foto size
const uniqueFotos = new Set();
let fotoAnomalies = 0;
for(const r of jsReports) {
   if (r.fotoData) {
       uniqueFotos.add(r.fotoData.length);
   }
}
console.log(`Unique fotoData lengths: ${uniqueFotos.size}`);

if (toDelete.length > 0) {
  const finalReports = reports.filter(r => !toDelete.includes(r.id));
  fs.writeFileSync(filePath, JSON.stringify(finalReports, null, 2), 'utf8');
  console.log(`Saved reports. Total is now ${finalReports.length}`);
}

