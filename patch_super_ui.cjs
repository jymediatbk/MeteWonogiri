const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex1 = /<button\s*onClick=\{fetchRegistryFiles\}\s*disabled=\{isFetchingRegistry\}\s*className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-2 transition-all"\s*>\s*\{isFetchingRegistry \? \(\s*<Loader2 className="w-3\.5 h-3\.5 animate-spin" \/>\s*\) : \(\s*<RefreshCw className="w-3\.5 h-3\.5" \/>\s*\)\}\{" "\}\s*Segarkan\s*<\/button>/;

const newCode1 = `<form onSubmit={handleSearchRegistry} className="flex gap-2 shrink-0">
                  <input
                    type="text"
                    placeholder="Cari data asli..."
                    value={registrySearch}
                    onChange={(e) => setRegistrySearch(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs w-48 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isFetchingRegistry}
                    className="px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all"
                  >
                    {isFetchingRegistry ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Cari"}
                  </button>
                  <button
                    type="button"
                    onClick={() => fetchRegistryFiles(1, false, registrySearch)}
                    disabled={isFetchingRegistry}
                    className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-2 transition-all"
                  >
                    {isFetchingRegistry ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                  </button>
                </form>`;

code = code.replace(regex1, newCode1);

const regex2 = /<\/tbody>\s*<\/table>\s*\)\}\s*<\/div>\s*<\/div>\s*\)}/;

const newCode2 = `</tbody>
                  </table>
                  
                  {registryHasMore && (
                    <div className="flex justify-center mt-6 mb-4">
                      <button
                        onClick={() => fetchRegistryFiles(registryPage + 1, true, registrySearch)}
                        disabled={isFetchingRegistry}
                        className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors flex items-center gap-2"
                      >
                        {isFetchingRegistry ? <Loader2 className="w-4 h-4 animate-spin" /> : "Muat Data Lanjutan"}
                      </button>
                    </div>
                  )}
                  
                )}
              </div>
            </div>
          )}`;

code = code.replace(regex2, newCode2);
fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Replaced UI for registry!");

