const fs = require("fs");
let content = fs.readFileSync("src/App.tsx", "utf8");

const oldStr = `                          </div>
                        )}
                        
                        {/* Hasil Verifikasi Pegawai & Gunakan Bahan Laporan */}
                        <RekapHasilVerifikasi 
                          verifiedReports={verifiedReportsByCurrentUser} 
                          onToggleBahanLaporan={handleToggleBahanLaporan} 
                          finalizedRecapReportIds={finalizedRecapReportIds}
                        />
                      </div>`;

const newStr = `                          </div>
                        )}
                          </>
                        )}
                        
                        {/* Hasil Verifikasi Pegawai & Gunakan Bahan Laporan */}
                        {activeVerificationTab === "Hasil" && (
                          <RekapHasilVerifikasi 
                            verifiedReports={verifiedReportsByCurrentUser} 
                            onToggleBahanLaporan={handleToggleBahanLaporan} 
                            finalizedRecapReportIds={finalizedRecapReportIds}
                          />
                        )}
                      </div>`;

if(content.includes(oldStr)) {
  content = content.replace(oldStr, newStr);
  fs.writeFileSync("src/App.tsx", content);
  console.log("Patched pegawai close");
} else {
  console.log("Pegawai close target not found");
}
