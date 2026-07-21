const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

if (!code.includes('import ImageViewerModal')) {
    code = code.replace(
        'import { motion } from "motion/react";',
        'import { motion } from "motion/react";\nimport ImageViewerModal from "./components/ImageViewerModal";'
    );
}

fs.writeFileSync('src/App.tsx', code);
console.log("Fixed App.tsx import part 2");
