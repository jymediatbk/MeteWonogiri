const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

// Replace Title
code = code.replace(
    '<Edit3 className="w-5 h-5 animate-pulse" />',
    '{isReadonly ? <Eye className="w-5 h-5 text-white" /> : <Edit3 className="w-5 h-5 animate-pulse" />}'
);

code = code.replace(
    '<h3 className="font-bold text-sm uppercase tracking-wide">Edit / Revisi Laporan Capaian</h3>',
    '<h3 className="font-bold text-sm uppercase tracking-wide">{isReadonly ? "Detail Laporan Capaian" : "Edit / Revisi Laporan Capaian"}</h3>'
);

// Replace Inputs
code = code.replace(/<input /g, '<input disabled={isReadonly} ');
code = code.replace(/<textarea /g, '<textarea disabled={isReadonly} ');

// Hide buttons if readonly
const simpanDraftStr = `{/* Simpan Draf */}`;
const kirimLaporanStr = `{/* Kirim Laporan */}`;

code = code.replace(
    simpanDraftStr,
    `{!isReadonly && (<>\n          {/* Simpan Draf */}`
);

code = code.replace(
    `<span>{isSubmitting ? "Memproses..." : "Kirim Laporan"}</span>
          </button>`,
    `<span>{isSubmitting ? "Memproses..." : "Kirim Laporan"}</span>
          </button>\n          </>)}`
);

fs.writeFileSync('src/components/ReportEditModal.tsx', code, 'utf8');
console.log("Done patching ReportEditModal.tsx");
