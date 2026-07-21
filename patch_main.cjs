const fs = require('fs');
let code = fs.readFileSync('src/main.tsx', 'utf8');

const mockStorage = `
try {
  var x = window.localStorage;
  x.getItem('test');
} catch (e) {
  const storageMock = {
    _data: {},
    getItem(key) { return this._data[key] || null; },
    setItem(key, value) { this._data[key] = value; },
    removeItem(key) { delete this._data[key]; },
    clear() { this._data = {}; }
  };
  Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true, enumerable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: storageMock, configurable: true, enumerable: true, writable: true });
}
`;

if (!code.includes('storageMock')) {
  // insert after imports
  code = code.replace(/import \'\.\/index\.css\';/g, "import './index.css';\n" + mockStorage);
  fs.writeFileSync('src/main.tsx', code);
}
