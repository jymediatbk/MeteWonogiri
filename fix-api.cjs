const http = require('http');

http.get('http://localhost:3000/api/db/load?collection=reports', (res) => {
  let rawData = '';
  res.on('data', (chunk) => { rawData += chunk; });
  res.on('end', () => {
    const parsed = JSON.parse(rawData);
    const reports = parsed.data;
    
    console.log("Total reports fetched:", reports.length);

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

    console.log(`Total anomalies to soft-delete: ${toDelete.length}`);

    let updatedCount = 0;
    for (const r of reports) {
      if (toDelete.includes(r.id)) {
        r._deleted = true;
        r.updatedAt = new Date().toISOString();
        updatedCount++;
      }
    }

    console.log(`Marked ${updatedCount} reports as _deleted.`);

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

    const req = http.request(options, (resPost) => {
      console.log(`POST STATUS: ${resPost.statusCode}`);
    });
    req.write(postData);
    req.end();
  });
});
