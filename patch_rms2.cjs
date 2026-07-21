const fs = require("fs");
let content = fs.readFileSync("src/App.tsx", "utf8");

const replacement = `                          </div>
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
                      </div>
                    )}`;

const target = "                        {/* Hasil Verifikasi Pegawai & Gunakan Bahan Laporan */}";

let parts = content.split(target);
if(parts.length > 1) {
    let secondPart = parts[1];
    let endIndex = secondPart.indexOf("                    )}");
    if(endIndex > -1) {
       let endStr = secondPart.substring(0, endIndex + "                    )}".length);
       
       let newContent = content.replace(`                          </div>
                        )}
                          
                        {/* Hasil Verifikasi Pegawai & Gunakan Bahan Laporan */}${endStr}`, replacement);
       fs.writeFileSync("src/App.tsx", newContent);
       console.log("Patched 2!");
    }
}
