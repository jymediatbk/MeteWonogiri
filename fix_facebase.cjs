const fs = require('fs');
let content = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const target = `                                {user.facePhoto && (
                                  <button
                                    onClick={() => {
                                      const a = document.createElement("a");
                                      a.href = user.facePhoto!;
                                      a.download = \`FaceData_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`;
                                      a.click();
                                    }}
                                    className="px-2 py-1 bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold"
                                    title="Unduh Foto Face Data"
                                  >
                                    👤 Unduh Wajah AI
                                  </button>
                                )}`;

const replacement = `                                {user.facePhoto && (
                                  <button
                                    onClick={() => {
                                      const a = document.createElement("a");
                                      a.href = user.facePhoto!;
                                      a.download = \`FaceData_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`;
                                      a.click();
                                    }}
                                    className="px-2 py-1 bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold"
                                    title="Unduh Foto Face Data"
                                  >
                                    👤 Unduh Wajah AI
                                  </button>
                                )}
                                {user.faceBase && (user.faceBase.mainFront || user.faceBase.mainRight || user.faceBase.mainLeft) && (
                                  <button
                                    onClick={() => {
                                      const fb = user.faceBase;
                                      if (fb?.mainFront?.url) downloadImageFromUrl(fb.mainFront.url, \`FaceBase_Front_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`);
                                      if (fb?.mainRight?.url) downloadImageFromUrl(fb.mainRight.url, \`FaceBase_Right_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`);
                                      if (fb?.mainLeft?.url) downloadImageFromUrl(fb.mainLeft.url, \`FaceBase_Left_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`);
                                      if (fb?.additionals) {
                                        fb.additionals.forEach((a, idx) => {
                                          if (a?.url) downloadImageFromUrl(a.url, \`FaceBase_Add_\${idx}_\${user.namaLengkap.replace(/\\s+/g, "_")}.jpeg\`);
                                        });
                                      }
                                    }}
                                    className="px-2 py-1 bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 rounded transition-colors flex items-center justify-center gap-1 border text-[9px] font-bold"
                                    title="Unduh 3D Face Base"
                                  >
                                    🧊 Unduh Face Base
                                  </button>
                                )}`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/SuperadminDashboard.tsx', content, 'utf8');
