const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

code = code.replace(
    '        canvas.toBlob((blob) => {\n          if (blob) resolve(blob);\n          else reject(new Error("Canvas toBlob failed"));\n        }, "image/jpeg", 0.7);',
    '        canvas.toBlob((blob) => {\n          if (blob) resolve(blob);\n          else reject(new Error("Canvas toBlob failed"));\n        }, "image/webp", 0.5);'
);

fs.writeFileSync('src/utils/imageUtils.ts', code);
console.log("Patched imageUtils.ts");
