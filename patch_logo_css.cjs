const fs = require('fs');
const file = 'src/App.tsx';
let code = fs.readFileSync(file, 'utf8');

// login logo container
code = code.replace(
  'className="w-24 h-24 mx-auto flex items-center justify-center cursor-pointer transition-all duration-300 drop-shadow-sm"',
  'className="w-24 h-24 mx-auto flex items-center justify-center cursor-pointer transition-all duration-300 drop-shadow-sm [&>img]:w-full [&>img]:h-full [&>img]:object-contain"'
);

// top nav logo container
code = code.replace(
  'className="w-10 h-10 bg-white shadow-sm border border-slate-100 rounded-lg flex items-center justify-center text-orange-500 shrink-0 overflow-hidden"',
  'className="w-10 h-10 bg-white shadow-sm border border-slate-100 rounded-lg flex items-center justify-center text-orange-500 shrink-0 overflow-hidden [&>img]:w-full [&>img]:h-full [&>img]:object-contain"'
);

fs.writeFileSync(file, code);
