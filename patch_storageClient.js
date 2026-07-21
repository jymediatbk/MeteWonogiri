const fs = require('fs');
let code = fs.readFileSync('src/utils/storageClient.ts', 'utf8');

if (!code.includes('resizeImageFile')) {
    code = code.replace(
        'import { generateThumbnail } from "./imageUtils";',
        'import { generateThumbnail, resizeImageFile } from "./imageUtils";'
    );
}

// Inside uploadFileToCloud
// Replace `const uploadTask = uploadBytesResumable(storageRef, file);`
// with logic that resizes the file if it's an image.
const originalUploadSetup = `
    // Format the main file path preserving original extension
    const uniqueName = \`\${fileDetailPath}/\${safeName}_\${timestamp}\${ext}\`;
    const storageRef = ref(storage, uniqueName);
    const uploadTask = uploadBytesResumable(storageRef, file);
`;

const newUploadSetup = `
    // Resize main image if it's an image (Max HD 1920x1080)
    let uploadFile = file;
    let finalExt = ext;
    if (file.type.startsWith("image/") && (file instanceof File)) {
      try {
        const resizedFile = await resizeImageFile(file, 1920, 1080);
        uploadFile = resizedFile;
        finalExt = ".webp"; // resizedFile uses webp
      } catch (err) {
        console.warn("Failed to resize main image, uploading original", err);
      }
    }

    // Format the main file path preserving original extension (or webp if resized)
    const uniqueName = \`\${fileDetailPath}/\${safeName}_\${timestamp}\${finalExt}\`;
    const storageRef = ref(storage, uniqueName);
    const uploadTask = uploadBytesResumable(storageRef, uploadFile);
`;

if (code.includes('const uploadTask = uploadBytesResumable(storageRef, file);')) {
    code = code.replace(originalUploadSetup, newUploadSetup);
    fs.writeFileSync('src/utils/storageClient.ts', code);
    console.log("Patched storageClient.ts");
} else {
    console.log("Could not find uploadTask in storageClient.ts");
}
