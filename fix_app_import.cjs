const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

if (!code.includes('import ImageViewerModal')) {
    code = code.replace(
        'import Header from "./components/Header";',
        'import Header from "./components/Header";\nimport ImageViewerModal from "./components/ImageViewerModal";'
    );
}

fs.writeFileSync('src/App.tsx', code);
console.log("Fixed App.tsx import");
