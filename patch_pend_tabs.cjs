const fs = require("fs");
let content = fs.readFileSync("src/App.tsx", "utf8");

const oldStr = `                              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-2">
                                Daftar Laporan Antrian Verifikasi
                              </h3>

                              {incomingPendukungReportsToReview.length === 0 ? (
                                <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl">`;

const newStr = `                              {/* Tabs for Antrean vs Hasil */}
                              <div className="flex border-b border-slate-200 gap-4 mb-4">
                                <button
                                  onClick={() => setActiveVerificationTab("Antrian")}
                                  className={\`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer \${
                                    activeVerificationTab === "Antrian" 
                                      ? "border-orange-500 text-orange-600" 
                                      : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                                  }\`}
                                >
                                  Antrean Verifikasi ({incomingPendukungReportsToReview.length})
                                </button>
                                <button
                                  onClick={() => setActiveVerificationTab("Hasil")}
                                  className={\`px-4 py-3 text-xs font-bold font-sans uppercase tracking-wider border-b-2 transition-colors cursor-pointer \${
                                    activeVerificationTab === "Hasil" 
                                      ? "border-orange-500 text-orange-600" 
                                      : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                                  }\`}
                                >
                                  Hasil Verifikasi
                                </button>
                              </div>

                              {activeVerificationTab === "Antrian" && (
                                <>
                                  {incomingPendukungReportsToReview.length === 0 ? (
                                <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl">`;

if(content.includes(oldStr)) {
  content = content.replace(oldStr, newStr);
  fs.writeFileSync("src/App.tsx", content);
  console.log("Patched pendukung tabs");
} else {
  console.log("Pendukung tabs target not found");
}
