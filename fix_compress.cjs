const fs = require('fs');
let content = fs.readFileSync('src/utils/storage.ts', 'utf8');
content = content.replace(
  'export const compressToWebP = async (data: string) => data;',
  'export const compressToWebP = async (file: any, maxW?: number, maxH?: number, q?: number) => { return new Promise<string>((resolve) => resolve("")); };'
);
fs.writeFileSync('src/utils/storage.ts', content, 'utf8');
