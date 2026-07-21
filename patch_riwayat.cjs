const fs = require('fs');
const path = require('path');

const targetPath = path.join(__dirname, 'src/components/VerifikasiDivisi.tsx');
let content = fs.readFileSync(targetPath, 'utf8');

// Also show the rekapData in the Riwayat tab so the Sekretaris can still download it!
const rincianHtml = `
                    {report.rekapData && report.rekapData.length > 0 && (
                      <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 mt-2 max-h-60 overflow-y-auto custom-scrollbar">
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
                        <div className="space-y-3">
                          {report.rekapData.map((row, idx) => (
                            <div key={idx} className="bg-white p-3 rounded-lg border border-slate-200">
                              <div className="flex justify-between items-start mb-1">
                                <span className="font-bold text-xs text-slate-800">{row.namaPegawai}</span>
                                {row.dataDukung && (
                                  <span className="text-[9px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">Ada Berkas</span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-slate-700 mb-1">{row.judulCapaian}</p>
                              <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                                <ExpandableText text={row.uraianDetail} maxLength={100} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
`;

content = content.replace(
  /{report\.rekapData\?\.length \|\| 0} entri staf\.\n\s*<\/p>\n\s*<\/div>\n\s*<\/div>/,
  `{report.rekapData?.length || 0} entri staf.\n                      </p>\n                    </div>\n                    ${rincianHtml}\n                  </div>`
);

fs.writeFileSync(targetPath, content);
console.log('Riwayat patched');
