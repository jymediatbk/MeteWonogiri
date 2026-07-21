const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

code = code.replace(
    'window.open(item.itemData.fileUrl, "_blank")',
    'setSelectedImageForModal(item.itemData.fileUrl)'
);

fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Patched SuperadminDashboard.tsx part 2");
