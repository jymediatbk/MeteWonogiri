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

code = code.replace(/_data: \{\},/g, "_data: {} as Record<string, string>,");
code = code.replace(/getItem\(key\)/g, "getItem(key: string)");
code = code.replace(/setItem\(key, value\)/g, "setItem(key: string, value: string)");
code = code.replace(/removeItem\(key\)/g, "removeItem(key: string)");
fs.writeFileSync('src/main.tsx', code);
