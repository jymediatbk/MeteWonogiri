const fs = require('fs');
let content = fs.readFileSync('src/components/LaporanPengamanan.tsx', 'utf8');

content = content.replace(
  /        <\/button>\n      <\/div>/g,
  `        </button>\n      </div>\n      {activeTab === "laporan" && (\n        <div className="flex justify-between items-center mb-4">\n          <h3 className="font-bold text-slate-800">Daftar Laporan</h3>\n          <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-medium" />\n        </div>\n      )}`
);

fs.writeFileSync('src/components/LaporanPengamanan.tsx', content);
