const fs = require('fs');
const file = 'src/App.tsx';
let code = fs.readFileSync(file, 'utf8');

// For the login view logo wrapper
code = code.replace(
  'className="cursor-pointer transition-all duration-300 drop-shadow-sm"',
  'className="w-24 h-24 mx-auto flex items-center justify-center cursor-pointer transition-all duration-300 drop-shadow-sm"'
);

// We can also ensure the top nav one works properly without white background if it's transparent, but for now just the size on login.
// Actually, in the nav bar it is:
// className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0 overflow-hidden"
code = code.replace(
  'className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0"',
  'className="w-10 h-10 bg-white shadow-sm border border-slate-100 rounded-lg flex items-center justify-center text-orange-500 shrink-0 overflow-hidden"'
);

fs.writeFileSync(file, code);
