const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'data', 'reports.json');
const raw = fs.readFileSync(filePath, 'utf8');
const reports = JSON.parse(raw);

console.log("Total reports:", reports.length);

const jsReports = reports.filter(r => r.authorRole === 'Jagat saksana' && !r._deleted);
console.log("Jagat saksana reports:", jsReports.length);

const byUserAndDateAndUraian = {};
for (const r of jsReports) {
  // Sometimes they spam same report multiple times in a day.
  // Group by name, date, title, and the first 20 chars of uraian
  const uraianPrefix = (r.uraian || "").substring(0, 30);
  const key = `${r.authorName}|${r.tanggal}|${r.judul}|${uraianPrefix}`;
  if (!byUserAndDateAndUraian[key]) {
    byUserAndDateAndUraian[key] = [];
  }
  byUserAndDateAndUraian[key].push(r);
}

let toDelete = [];
for (const [key, list] of Object.entries(byUserAndDateAndUraian)) {
  if (list.length > 1) {
    console.log(`Key ${key} has ${list.length} duplicates.`);
    // Keep one, mark rest as deleted
    list.sort((a, b) => {
        const timeA = new Date(a.createdAt || a.tanggal || 0).getTime();
        const timeB = new Date(b.createdAt || b.tanggal || 0).getTime();
        return timeA - timeB;
    }); 
    for (let i = 1; i < list.length; i++) {
      toDelete.push(list[i].id);
    }
  }
}

console.log(`Found ${toDelete.length} anomalies to delete based on content.`);

// Another check: reports with exact same foto size/data as another one by same person
let duplicateFotos = 0;
const fotoHashes = new Set();
for(const r of jsReports) {
    if (r.fotoData && r.fotoData.length > 100) {
        const hash = r.authorName + "|" + r.fotoData.length;
        if (fotoHashes.has(hash)) {
            if (!toDelete.includes(r.id)) {
               toDelete.push(r.id);
               duplicateFotos++;
            }
        } else {
            fotoHashes.add(hash);
        }
    }
}
console.log(`Found ${duplicateFotos} anomalies to delete based on duplicate photos.`);

console.log(`Total to delete: ${toDelete.length}`);

if (toDelete.length > 0) {
  const finalReports = reports.filter(r => !toDelete.includes(r.id));
  fs.writeFileSync(filePath, JSON.stringify(finalReports, null, 2), 'utf8');
  console.log(`Saved reports. Total is now ${finalReports.length}`);
}

