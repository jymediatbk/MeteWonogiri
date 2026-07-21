const fs = require("fs");
let content = fs.readFileSync("src/App.tsx", "utf8");

const oldStr = `                                  </div>
                                ))
                              )}
                              
                              <RekapHasilVerifikasi 
                                verifiedReports={verifiedPendukungReportsByCurrentUser} 
                                onToggleBahanLaporan={handleToggleBahanLaporan} 
                                title="Hasil Verifikasi Pegawai Pendukung" 
                                description="Daftar laporan tenaga pendukung yang sudah diverifikasi." 
                                finalizedRecapReportIds={finalizedRecapReportIds}
                              />
                            </div>`;

const newStr = `                                  </div>
                                ))
                              )}
                                </>
                              )}
                              
                              {activeVerificationTab === "Hasil" && (
                                <RekapHasilVerifikasi 
                                  verifiedReports={verifiedPendukungReportsByCurrentUser} 
                                  onToggleBahanLaporan={handleToggleBahanLaporan} 
                                  title="Hasil Verifikasi Pegawai Pendukung" 
                                  description="Daftar laporan tenaga pendukung yang sudah diverifikasi." 
                                  finalizedRecapReportIds={finalizedRecapReportIds}
                                />
                              )}
                            </div>`;

if(content.includes(oldStr)) {
  content = content.replace(oldStr, newStr);
  fs.writeFileSync("src/App.tsx", content);
  console.log("Patched pendukung close");
} else {
  console.log("Pendukung close target not found");
}
