const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const regex = /\) : renderShowPresensi && renderPresensiType && currentUser \? \(/;

const replacement = `) : isBlockedRoleAndCheckedOut && currentUser ? (
            <div className="flex-1 flex flex-col justify-center items-center px-4 py-16 bg-slate-50 min-h-screen">
               <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-xl border border-slate-200">
                  <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">Akses Selesai</h3>
                  <p className="text-sm text-slate-600 mb-8 leading-relaxed">
                    Anda sudah melakukan presensi pulang hari ini. Akses ke dalam aplikasi dibatasi untuk menghemat biaya komputasi dan layanan. Silakan kembali besok.
                  </p>
                  <button onClick={handleLogout} className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-6 rounded-xl text-sm transition-colors shadow-sm">
                    Keluar Sesi
                  </button>
               </div>
            </div>
          ) : renderShowPresensi && renderPresensiType && currentUser ? (`

content = content.replace(regex, replacement);

fs.writeFileSync('src/App.tsx', content);
