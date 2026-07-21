const fs = require('fs');
const path = require('path');
const http = require('http');

const filePath = path.join(__dirname, 'data', 'reports.json');
const raw = fs.readFileSync(filePath, 'utf8');
const reports = JSON.parse(raw);

console.log("Total reports initially:", reports.length);

const jsReports = reports.filter(r => r.authorRole === 'Jagat saksana' && !r._deleted);

const byUserAndDateAndUraian = {};
for (const r of jsReports) {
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

console.log(`Total to soft-delete: ${toDelete.length}`);

// Modify the reports array
let updatedCount = 0;
for (const r of reports) {
  if (toDelete.includes(r.id)) {
    r._deleted = true;
    r.updatedAt = new Date().toISOString();
    updatedCount++;
  }
}

console.log(`Marked ${updatedCount} reports as _deleted.`);

// Send via POST to /api/db/save
const postData = JSON.stringify({
  collection: "reports",
  data: reports
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/db/save',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    console.log(`BODY: ${chunk}`);
  });
  res.on('end', () => {
    console.log('No more data in response.');
  });
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.write(postData);
req.end();

