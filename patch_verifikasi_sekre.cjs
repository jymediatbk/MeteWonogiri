const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/VerifikasiDivisi.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// 1. Remove Nama Pegawai from XLSX header
content = content.replace(
  '["No", "Nama Pegawai", "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],',
  '["No", "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],'
);

// 2. Remove row.namaPegawai from wsData.push
content = content.replace(
  '        (idx + 1).toString(),\n        row.namaPegawai,\n        row.judulCapaian,',
  '        (idx + 1).toString(),\n        row.judulCapaian,'
);

// 3. Remove column width for Nama Pegawai
content = content.replace(
  '      { wch: 5 },  // No\n      { wch: 25 }, // Nama Pegawai\n      { wch: 30 }, // Judul',
  '      { wch: 5 },  // No\n      { wch: 30 }, // Judul'
);

// 4. Remove namaPegawai from the Antrean render
content = content.replace(
  '<span className="font-bold text-xs text-slate-800">{row.namaPegawai}</span>',
  '<span className="font-bold text-xs text-slate-800">Capaian Staf</span>'
);

// 5. Remove namaPegawai from the Riwayat render
content = content.replace(
  '<span className="font-bold text-xs text-slate-800">{row.namaPegawai}</span>',
  '<span className="font-bold text-xs text-slate-800">Capaian Staf</span>'
);

fs.writeFileSync(targetPath, content);
console.log('VerifikasiDivisi.tsx patched for anonymous staff reports');
