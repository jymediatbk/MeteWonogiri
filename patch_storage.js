const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const storageMock = `
const safeGetItem = (storage, key) => {
  try { return storage.getItem(key); } catch (e) { return null; }
};
const safeSetItemDirect = (storage, key, val) => {
  try { storage.setItem(key, val); } catch (e) {}
};
const safeRemoveItem = (storage, key) => {
  try { storage.removeItem(key); } catch (e) {}
};
`;

code = code.replace('const safeStorageSetItem', storageMock + 'const safeStorageSetItem');

code = code.replace(/localStorage\.getItem\(([^)]+)\)/g, 'safeGetItem(localStorage, $1)');
code = code.replace(/sessionStorage\.getItem\(([^)]+)\)/g, 'safeGetItem(sessionStorage, $1)');

code = code.replace(/localStorage\.setItem\(([^,]+),\s*([^)]+)\)/g, 'safeSetItemDirect(localStorage, $1, $2)');
code = code.replace(/sessionStorage\.setItem\(([^,]+),\s*([^)]+)\)/g, 'safeSetItemDirect(sessionStorage, $1, $2)');

code = code.replace(/localStorage\.removeItem\(([^)]+)\)/g, 'safeRemoveItem(localStorage, $1)');
code = code.replace(/sessionStorage\.removeItem\(([^)]+)\)/g, 'safeRemoveItem(sessionStorage, $1)');

fs.writeFileSync('src/App.tsx', code);
