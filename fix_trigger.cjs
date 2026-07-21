const fs = require('fs');
let content = fs.readFileSync('src/utils/storage.ts', 'utf8');
content = content.replace(
  'export const triggerDriveSync = async () => {};',
  'export const triggerDriveSync = async (filename?: string, fileType?: string, fileSize?: number) => {};'
);
fs.writeFileSync('src/utils/storage.ts', content, 'utf8');
