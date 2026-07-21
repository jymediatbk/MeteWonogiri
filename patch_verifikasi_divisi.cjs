const fs = require('fs');
const path = require('path');

const appPath = path.join(__dirname, 'src/App.tsx');
let content = fs.readFileSync(appPath, 'utf8');

// 1. Add import
if (!content.includes('import VerifikasiDivisi')) {
  content = content.replace(
    'import DashboardVerifier from "./components/DashboardVerifier";',
    'import DashboardVerifier from "./components/DashboardVerifier";\nimport VerifikasiDivisi from "./components/VerifikasiDivisi";'
  );
}

// 2. Add to desktop sidebar
const desktopSidebarBtn = `
                              {currentUser?.jabatan === "Sekretaris" && (
                                <button
                                  onClick={() => {
                                    setActiveTab("verifikasi_divisi");
                                    syncDataFromStorage();
                                  }}
                                  className={\`w-full flex items-center justify-between px-4 py-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer \${
                                    activeTab === "verifikasi_divisi"
                                      ? "bg-orange-600 text-white font-bold"
                                      : "hover:bg-slate-800 text-slate-300"
                                  }\`}
                                >
                                  <div className="flex items-center gap-3">
                                    <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                    <span>Verifikasi Divisi</span>
                                  </div>
                                </button>
                              )}
`;

if (!content.includes('"verifikasi_divisi"')) {
  // Find "<span>Verifikasi Laporan</span>" and the closing </button>
  const targetDesktop = /<span>Verifikasi Laporan<\/span>\s*<\/div>\s*(?:\{incomingReportsToReview\.length > 0 && \([\s\S]*?\}\))?\s*<\/button>/;
  content = content.replace(targetDesktop, (match) => match + desktopSidebarBtn);
}

// 3. Add to mobile sidebar
const mobileSidebarBtn = `
                                {currentUser?.jabatan === "Sekretaris" && (
                                  <button
                                    onClick={() => {
                                      setActiveTab("verifikasi_divisi");
                                      setIsMobileMenuOpen(false);
                                      syncDataFromStorage();
                                    }}
                                    className={\`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer \${
                                      activeTab === "verifikasi_divisi"
                                        ? "bg-orange-600 text-white font-bold shadow-md shadow-orange-900/10"
                                        : "hover:bg-slate-800 text-slate-300"
                                    }\`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <CheckCircle className="w-4 h-4 shrink-0 text-orange-400" />
                                      <span>Verifikasi Divisi</span>
                                    </div>
                                  </button>
                                )}
`;

// It will match twice (desktop and mobile), so we just replace globally, but the regex structure for mobile is slightly different.
// The mobile one is in `id="mobile-nav-review"`
const targetMobile = /id="mobile-nav-review"[\s\S]*?<span>Verifikasi Laporan<\/span>\s*<\/div>\s*(?:\{incomingReportsToReview\.length > 0 && \([\s\S]*?\}\))?\s*<\/button>/;
if (!content.includes('id="mobile-nav-review-divisi"')) { // Use a marker to ensure we don't add multiple times
  content = content.replace(targetMobile, (match) => match + mobileSidebarBtn.replace('<button', '<button id="mobile-nav-review-divisi"'));
}

// 4. Add the component render
const renderComponent = `
                    {activeTab === "verifikasi_divisi" && currentUser?.jabatan === "Sekretaris" && (
                      <VerifikasiDivisi 
                        currentUser={currentUser} 
                        reports={reports} 
                        onUpdateReport={async (reportId, status, rating, notes) => {
                          const updatedReports = reports.map((r) => {
                            if (r.id === reportId) {
                              return {
                                ...r,
                                status: status as any,
                                rating,
                                catatanKoreksi: notes,
                                verifiedBy: currentUser?.username || null,
                                verifiedAt: new Date().toISOString(),
                                updatedAt: new Date().toISOString(),
                              };
                            }
                            return r;
                          });
                          setReports(updatedReports);
                          await saveReports(updatedReports);
                          const showNotificationEvent = new CustomEvent("showNotification", {
                            detail: {
                              message: status === "Disetujui" ? "Rekap laporan berhasil disetujui." : "Rekap laporan ditolak/direvisi.",
                              type: "success"
                            }
                          });
                          window.dispatchEvent(showNotificationEvent);
                        }}
                      />
                    )}
`;
// Let's find `{/* TAB 4: VERIFICATION AND APPROVALS */}` and insert before it
if (!content.includes('<VerifikasiDivisi')) {
  content = content.replace(
    '{/* TAB 4: VERIFICATION AND APPROVALS */}',
    renderComponent + '\n                    {/* TAB 4: VERIFICATION AND APPROVALS */}'
  );
}

// Wait, the showNotification is a function in scope, we can just use it directly!
content = content.replace(
  /const showNotificationEvent = new CustomEvent[\s\S]*?window.dispatchEvent\(showNotificationEvent\);/,
  `showNotification(status === "Disetujui" ? "Rekap laporan berhasil disetujui." : "Rekap laporan ditolak/direvisi.", "success");`
);


fs.writeFileSync(appPath, content);
console.log('App.tsx patched!');
