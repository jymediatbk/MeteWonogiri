const fs = require('fs');
let content = fs.readFileSync('src/components/LaporanPengamanan.tsx', 'utf8');

content = content.replace(
  /const \[activeTab, setActiveTab\] = useState<"laporan" \| "rekap_presensi">\(\s*"laporan",\s*\);/g,
  `const [activeTab, setActiveTab] = useState<"laporan" | "rekap_presensi">("laporan");\n  const [filterDate, setFilterDate] = useState<string>(new Date().toISOString().split("T")[0]);`
);

content = content.replace(
  /const sortedReports = \[\.\.\.reports\]\.sort\(\(a, b\) => \{/g,
  `const sortedReports = [...reports]\n    .filter((r) => r.tanggal.startsWith(filterDate))\n    .sort((a, b) => {`
);

fs.writeFileSync('src/components/LaporanPengamanan.tsx', content);
