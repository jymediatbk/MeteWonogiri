const fs = require('fs');
const records = JSON.parse(fs.readFileSync('data/presensi_records.json'));
const deleted = JSON.parse(fs.readFileSync('data/deleted_ids.json'));
console.log("Total records:", records.length);
console.log("Total deleted presensi in deleted_ids:", deleted.ids.filter(x => x && x.startsWith("presensi")).length);
