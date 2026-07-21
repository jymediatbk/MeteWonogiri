const fs = require('fs');

let content = fs.readFileSync('src/App.tsx', 'utf8');
const lines = content.split('\n');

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

const mobileSidebarBtn = `
                                {currentUser?.jabatan === "Sekretaris" && (
                                  <button
                                    id="mobile-nav-review-divisi"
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

// Insert mobile first (higher line number) to not mess up desktop line numbers!
lines.splice(5354, 0, mobileSidebarBtn);
lines.splice(4744, 0, desktopSidebarBtn);

fs.writeFileSync('src/App.tsx', lines.join('\n'));
console.log("Done");
