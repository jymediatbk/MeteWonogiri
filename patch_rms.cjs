const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/ReportManagementSection.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// The component gets currentUser.
// In the export, modify handleDownloadExcel to use authorName instead of row.namaPegawai if currentUser.jabatan === "Sekretaris"
content = content.replace(
  'row.namaPegawai,',
  'currentUser?.jabatan === "Sekretaris" ? report.authorName : row.namaPegawai,'
);

content = content.replace(
  '<td className="px-2 py-1.5 font-bold text-slate-800 truncate">{row.namaPegawai}</td>',
  '<td className="px-2 py-1.5 font-bold text-slate-800 truncate">{currentUser?.jabatan === "Sekretaris" ? rep.authorName : row.namaPegawai}</td>'
);

fs.writeFileSync(targetPath, content);
console.log('ReportManagementSection patched for Sekretaris');
