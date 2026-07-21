const fs = require("fs");
let lines = fs.readFileSync("src/App.tsx", "utf8").split('\n');

const newLines = `                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await Promise.all([fetchAllFromApi(true), fetchNonCoreCollections()]);
                                    syncDataFromStorage();
                                    showNotification("Data berhasil diperbarui.", "success");
                                  } catch (e) {
                                    showNotification("Gagal menyegarkan data.", "error");
                                  }
                                }}`;

// The block to replace is currently 17 lines that I inserted in fix1.cjs
// starting at line 8604. Let's see what is exactly at 8604
// Let's print the lines first to be safe.
console.log(lines.slice(8600, 8620).join('\n'));

