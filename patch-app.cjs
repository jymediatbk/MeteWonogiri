const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /const isBlockedRoleAndNoCheckIn = currentUser &&\s*!isPresensiDisabledToday\(\) &&\s*\(currentUser\.jabatan === "Staf Pelaksana" \|\| currentUser\.jabatan === "Pegawai Pendukung"\) &&\s*!isSuperadmin &&\s*!presensiRecords\.some\(r => r\.userId === currentUser\.id && r\.date === todayDateStr && r\.checkInTime && !r\._deleted\);/;

const replacement = `const isBlockedRoleAndNoCheckIn = currentUser &&
    !isPresensiDisabledToday() &&
    (currentUser.jabatan === "Staf Pelaksana" || currentUser.jabatan === "Pegawai Pendukung") &&
    !isSuperadmin &&
    !presensiRecords.some(r => r.userId === currentUser.id && r.date === todayDateStr && r.checkInTime && !r._deleted);

  const isBlockedRoleAndCheckedOut = currentUser &&
    !isSuperadmin &&
    (currentUser.jabatan === "Staf Pelaksana" || currentUser.jabatan === "Pegawai Pendukung") &&
    presensiRecords.some(r => r.userId === currentUser.id && r.date === todayDateStr && r.checkOutTime && !r._deleted);
`;

content = content.replace(regex, replacement);

fs.writeFileSync('src/App.tsx', content);
