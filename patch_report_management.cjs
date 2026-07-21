const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/ReportManagementSection.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// Add imports
if (!content.includes('import * as XLSX')) {
  content = content.replace(
    'import { LaporanHarian } from "../types";',
    'import { LaporanHarian } from "../types";\nimport * as XLSX from "xlsx";\nimport { saveAs } from "file-saver";\nimport { Download } from "lucide-react";'
  );
}

// Add handleDownloadExcel inside the component
const downloadFunc = `
  const handleDownloadExcel = (report: LaporanHarian) => {
    if (!report.rekapData || report.rekapData.length === 0) {
      alert("Tidak ada data rekap untuk diunduh.");
      return;
    }

    const wsData = [
      ["No", "Nama Pegawai", "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],
    ];

    report.rekapData.forEach((row: any, idx: number) => {
      wsData.push([
        (idx + 1).toString(),
        row.namaPegawai,
        row.judulCapaian,
        row.uraianDetail,
        row.dataDukung || "-",
        row.dokumentasi || "-",
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    ws["!cols"] = [
      { wch: 5 },  { wch: 25 }, { wch: 30 }, { wch: 50 }, { wch: 25 }, { wch: 25 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Laporan");
    
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileName = \`Laporan_Subbagian_\${report.tanggal}.xlsx\`;
    
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), fileName);
  };
`;

if (!content.includes('handleDownloadExcel')) {
  content = content.replace(
    'export default function ReportManagementSection',
    downloadFunc + '\nexport default function ReportManagementSection'
  );
}

// Add button
const btnHtml = `
              {rep.isRekap && rep.rekapData && (
                <button
                  onClick={() => handleDownloadExcel(rep)}
                  className="mt-2 px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer w-fit"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh XLSX
                </button>
              )}
`;

if (!content.includes('Unduh XLSX')) {
  content = content.replace(
    '<h4 className="font-bold">{rep.judul}</h4>',
    '<h4 className="font-bold">{rep.judul}</h4>\n              ' + btnHtml
  );
}

fs.writeFileSync(targetPath, content);
console.log('ReportManagementSection patched');
