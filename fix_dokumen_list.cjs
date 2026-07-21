const fs = require('fs');
let content = fs.readFileSync('src/components/DokumenLaporanList.tsx', 'utf8');

const effectRegex = /useEffect\(\(\) => \{\s*const unsub = onSnapshot\(collection\(db, "dokumenLaporan"\), \(snapshot\) => \{\s*const docs: DokumenLaporan\[\] = \[\];\s*snapshot\.forEach\(\(d\) => \{\s*const data = d\.data\(\) as Omit<DokumenLaporan, "id">;\s*if \(!data\._deleted && data\.userId === currentUser\.id\) \{\s*docs\.push\(\{ \.\.\.data, id: d\.id \}\);\s*\}\s*\}\);\s*setDocuments\(docs\.sort\(\(a, b\) => new Date\(b\.createdAt\)\.getTime\(\) - new Date\(a\.createdAt\)\.getTime\(\)\)\);\s*\}\);\s*return unsub;\s*\}, \[currentUser\.id\]\);/m;

const replacement = `useEffect(() => {
    let isMounted = true;
    fetch("/api/db/load?collection=dokumenLaporan")
      .then(r => r.json())
      .then(data => {
        if (!isMounted) return;
        let result = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);
        const docs = result
          .filter((d: any) => !d._deleted && d.userId === currentUser.id)
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setDocuments(docs);
      })
      .catch(e => console.error(e));
    return () => { isMounted = false; };
  }, [currentUser.id]);`;

content = content.replace(effectRegex, replacement);

const deleteRegex = /await updateDoc\(doc\(db, "dokumenLaporan", docItem\.id\), \{ _deleted: true \}\);/g;
const deleteReplacement = `await updateDoc(doc(db, "dokumenLaporan", docItem.id), { _deleted: true });\n                      setDocuments(prev => prev.filter(d => d.id !== docItem.id));`;

content = content.replace(deleteRegex, deleteReplacement);
fs.writeFileSync('src/components/DokumenLaporanList.tsx', content, 'utf8');
