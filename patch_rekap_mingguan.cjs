const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/RekapLaporanMingguanBulanan.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// The compiledData already maps: namaPegawai: r.isRekap ? rekapRow.namaPegawai : r.authorName
// If currentUser.jabatan === "Sekretaris", they should only see the Kasubbag's name (which is authorName) for rekap reports too.
// Let's modify compiledData logic:
content = content.replace(
  '            namaPegawai: rekapRow.namaPegawai,',
  '            namaPegawai: currentUser?.jabatan === "Sekretaris" ? r.authorName : rekapRow.namaPegawai,'
);

// Actually, wait, if Sekretaris looks at RekapLaporanMingguanBulanan, the whole column could just show Kasubbag's name for everything.
// The user says "kompilasi data sepenuhnya menjadi dokumen baru tidak ada nama pegawai...".
// By changing `rekapRow.namaPegawai` to `r.authorName` when `currentUser.jabatan === "Sekretaris"`, it will show Kasubbag's name for all rows in that rekap, perfectly merging it into one document conceptually.

// We don't even need to remove the column here, just replace the value with Kasubbag's name (r.authorName). 
// And wait, if Kasubbag views it, it shows staff names.
// Wait, the user specifically mentioned "Laporan yang di terima Sekretaris". Let's also replace it in VerifikasiDivisi so that if we ever re-added it, it's correct. But we already removed it entirely there.

fs.writeFileSync(targetPath, content);
console.log('RekapLaporanMingguanBulanan patched');
