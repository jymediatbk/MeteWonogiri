const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');
const block = `      if (!found) {
        updated.push({
            ...report,
            status: action,
            rating: action === "Direvisi" ? null : rating,
            catatanKoreksi:
              notes.trim() ||
              (action === "Direvisi"
                ? "Perlu direvisi."
                : "Laporan diterima dan dichecklist pimpinan."),
            verifiedBy: isSuperadmin
              ? "Admin_Korektor"
              : currentUser?.username || "Pimpinan",
            verifiedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isReadByUser: false,
        });
      }
`;
// Only replace occurrences after the first one
let parts = code.split(block);
if (parts.length > 2) {
  let newCode = parts[0] + block + parts.slice(1).join("");
  fs.writeFileSync('src/App.tsx', newCode, 'utf8');
  console.log("Fixed occurrences!");
} else {
  console.log("No multiple occurrences found.");
}
