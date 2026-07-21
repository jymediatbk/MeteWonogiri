const fs = require('fs');
let content = fs.readFileSync('src/components/ReportCreator.tsx', 'utf8');

const regex = /const q = query\(collection\(db, "dokumenLaporan"\), where\("userId", "==", currentUser\.id\)\);\s*return onSnapshot\(q, \(snap\) => \{\s*const docs: DokumenLaporan\[\] = \[\];\s*snap\.forEach\(d => \{\s*const data = d\.data\(\) as Omit<DokumenLaporan, "id">;\s*if \(!data\._deleted && !data\.attachedToReportId\) \{\s*docs\.push\(\{ id: d\.id, \.\.\.data \}\);\s*\}\s*\}\);\s*setUnattachedDocs\(docs\);\s*\}\);/m;

const replacement = `let isMounted = true;
    fetch("/api/db/load?collection=dokumenLaporan")
      .then(r => r.json())
      .then(data => {
        if (!isMounted) return;
        let result = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
        const docs = result.filter((d: any) => !d._deleted && !d.attachedToReportId && d.userId === currentUser.id);
        setUnattachedDocs(docs);
      })
      .catch(e => console.error(e));
      
    return () => { isMounted = false; };`;

content = content.replace(regex, replacement);
fs.writeFileSync('src/components/ReportCreator.tsx', content, 'utf8');
