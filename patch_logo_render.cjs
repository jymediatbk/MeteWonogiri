const fs = require('fs');
const file = 'src/App.tsx';
let code = fs.readFileSync(file, 'utf8');
code = code.replace(
  '__html: customLogoHtml ||',
  '__html: (customLogoHtml ? customLogoHtml.replace(/style="[^"]*"/, \'style="width: 100%; height: 100%; object-fit: contain;"\') : null) ||'
);
code = code.replace(
  '__html:\n                        customLogoHtml ||',
  '__html:\n                        (customLogoHtml ? customLogoHtml.replace(/style="[^"]*"/, \'style="width: 100%; height: 100%; object-fit: contain;"\') : null) ||'
);
fs.writeFileSync(file, code);
