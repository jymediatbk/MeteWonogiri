#!/bin/bash
sed -i 's/const currentReports = loadReports();/const currentReports = reports;\n      let found = false;\n/g' src/App.tsx

sed -i 's/        if (r.id === report.id) {/        if (r.id === report.id) {\n          found = true;/g' src/App.tsx

sed -i '/await saveReports(updated);/i \      if (!found) {\n        updated.push({\n            ...report,\n            status: action,\n            rating: action === "Direvisi" ? null : rating,\n            catatanKoreksi:\n              notes.trim() ||\n              (action === "Direvisi"\n                ? "Perlu direvisi."\n                : "Laporan diterima dan dichecklist pimpinan."),\n            verifiedBy: isSuperadmin\n              ? "Admin_Korektor"\n              : currentUser?.username || "Pimpinan",\n            verifiedAt: new Date().toISOString(),\n            updatedAt: new Date().toISOString(),\n            isReadByUser: false,\n        });\n      }\n' src/App.tsx
