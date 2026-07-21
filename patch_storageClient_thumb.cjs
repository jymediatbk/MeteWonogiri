const fs = require('fs');
let code = fs.readFileSync('src/utils/storageClient.ts', 'utf8');

code = code.replace(
    'const thumbBlob = await generateThumbnail(file, 800, 800);',
    'const thumbBlob = await generateThumbnail(file, 400, 400);'
);

code = code.replace(
    'const thumbUniqueName = `${fileDetailPath}/thumb_${safeName}_${timestamp}.jpg`;',
    'const thumbUniqueName = `${fileDetailPath}/thumb_${safeName}_${timestamp}.webp`;'
);

fs.writeFileSync('src/utils/storageClient.ts', code);
console.log("Patched storageClient.ts thumb");
