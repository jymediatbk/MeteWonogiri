const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/VerifikasiDivisi.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// 1. Add imports
if (!content.includes('import * as XLSX')) {
  content = content.replace(
    'import { ExpandableText } from "./ExpandableText";',
    'import { ExpandableText } from "./ExpandableText";\nimport * as XLSX from "xlsx";\nimport { saveAs } from "file-saver";\nimport { Download } from "lucide-react";'
  );
}

// 2. Add handleDownloadExcel function
const handleDownloadCode = `
  const handleDownloadExcel = (report: LaporanHarian) => {
    if (!report.rekapData || report.rekapData.length === 0) {
      alert("Tidak ada data rekap untuk diunduh.");
      return;
    }

    const wsData = [
      ["No", "Nama Pegawai", "Judul Capaian", "Uraian Detail", "Data Dukung", "Dokumentasi"],
    ];

    report.rekapData.forEach((row, idx) => {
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
    
    // Auto-size columns
    ws["!cols"] = [
      { wch: 5 },  // No
      { wch: 25 }, // Nama Pegawai
      { wch: 30 }, // Judul
      { wch: 50 }, // Uraian
      { wch: 25 }, // Data Dukung
      { wch: 25 }, // Dokumentasi
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Laporan");
    
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileName = \`Rekap_Laporan_\${report.authorName.replace(/\\s+/g, "_")}_\${report.tanggal}.xlsx\`;
    
    saveAs(new Blob([wbout], { type: "application/octet-stream" }), fileName);
  };
`;

if (!content.includes('handleDownloadExcel')) {
  content = content.replace(
    'const handleSubmit = async (reportId: string, status: string) => {',
    handleDownloadCode + '\n  const handleSubmit = async (reportId: string, status: string) => {'
  );
}

// 3. Add Download Button next to "Rincian Rekap Staf" title in Antrian
const downloadButtonHtml = `
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5" />
                            Rincian Rekap Staf
                          </h4>
                          <button
                            onClick={() => handleDownloadExcel(report)}
                            className="px-2 py-1 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> Unduh XLSX
                          </button>
                        </div>
`;

content = content.replace(
  /<h4 className="text-\[10px\] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1">[\s\S]*?Rincian Rekap Staf[\s\S]*?<\/h4>/g,
  downloadButtonHtml
);

// We need to also add it to the Riwayat tab, wait, Riwayat tab doesn't show the rekapData array right now. Let's see if we should add it.
// Wait, the user wants the ability to download it. Let's make sure `Download` is imported (I added it to the import).

fs.writeFileSync(targetPath, content);
console.log('VerifikasiDivisi patched with XLSX download!');
