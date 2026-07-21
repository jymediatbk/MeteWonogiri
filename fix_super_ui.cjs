const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex = /<\/table>\s*\{registryHasMore && \(\s*<div className="flex justify-center mt-6 mb-4">\s*<button[\s\S]*?<\/button>\s*<\/div>\s*\)\}\s*\)\}\s*<\/div>\s*<\/div>\s*\)\}/;

const newCode = `</table>
                  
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
                </>
                )}
              </div>
            </div>
          )}`;

if (regex.test(code)) {
    code = code.replace(regex, newCode);
    fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
    console.log("Fixed UI syntax!");
} else {
    console.log("Regex not found!");
}

