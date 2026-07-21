const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
const pPath = path.join(dataDir, 'presensi_records.json');

const data = JSON.parse(fs.readFileSync(pPath, 'utf8'));
let changed = false;

data.forEach((rec) => {
  if (rec && rec.checkOutTime) {
    if (rec.checkOutTime.includes("13:00:00.000Z")) {
      const coDate = new Date(rec.checkOutTime);
      const isFriday = coDate.getDay() === 5;
      const targetTimeStr = isFriday ? "16:30:00" : "16:00:00";
      const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
      const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
      rec.checkOutTime = correctDate.toISOString();
      if (!rec.checkOutMethod) rec.checkOutMethod = "system";
      changed = true;
    }
    if (rec.checkOutMethod === "system") {
      const todayStr = new Date().toISOString().split("T")[0];
      const rDateStr = rec.date || rec.checkOutTime.split("T")[0];
      if (rDateStr === todayStr) {
        rec.checkOutTime = undefined;
        rec.checkOutMethod = undefined;
        rec.checkOutPhoto = undefined;
        rec.checkOutLocation = undefined;
        rec.analysis = undefined;
        changed = true;
      }
    }
  }
});

if (changed) {
  fs.writeFileSync(pPath, JSON.stringify(data, null, 2), "utf8");
  console.log("Fixed presensi_records.json on disk.");
}
