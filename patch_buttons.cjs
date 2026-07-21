const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldDeleteBtn = `<button
                                      onClick={() => handleDeleteReport(rep.id)}
                                      className="p-2 text-slate-500 hover:text-red-600"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>`;

const newButtons = `{rep.status === "Pending" && (
                                      <button
                                        onClick={() => setEditingReport(rep)}
                                        className="p-2 text-slate-500 hover:text-blue-600"
                                        title="Lihat Laporan"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    )}
                                    {rep.status === "Draft" && (
                                      <button
                                        onClick={() => handleDeleteReport(rep.id)}
                                        className="p-2 text-slate-500 hover:text-red-600"
                                        title="Hapus Laporan"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}`;

code = code.replace(oldDeleteBtn, newButtons);
fs.writeFileSync('src/App.tsx', code, 'utf8');
console.log("Patched buttons in App.tsx!");
