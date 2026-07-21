const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
const files = fs.readdirSync(dataDir).filter(f => f.startsWith('presensi_') && f.endsWith('.json'));

let changedFiles = 0;

for (const file of files) {
  const filePath = path.join(dataDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let fileChanged = false;
  
  for (const record of data) {
    if (record.checkOutMethod === 'system' && record.checkOutTime) {
      const coDate = new Date(record.checkOutTime);
      const isFriday = coDate.getDay() === 5;
      const targetTimeStr = isFriday ? '16:30:00' : '16:00:00';
      const rDateStr = record.date || record.checkInTime.split('T')[0];
      const correctDate = new Date(`${rDateStr}T${targetTimeStr}+07:00`);
      
      if (record.checkOutTime !== correctDate.toISOString()) {
        record.checkOutTime = correctDate.toISOString();
        fileChanged = true;
      }
    }
  }
  
  if (fileChanged) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    changedFiles++;
  }
}
console.log(`Updated ${changedFiles} presensi files.`);
