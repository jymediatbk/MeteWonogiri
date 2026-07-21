const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

if (!code.includes('import ImageViewerModal')) {
    code = code.replace(
        'import React, { useState } from "react";',
        'import React, { useState } from "react";\nimport ImageViewerModal from "./ImageViewerModal";'
    );
}

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx import");
