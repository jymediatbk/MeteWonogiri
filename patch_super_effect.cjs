const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex = /if \(activeSuperTab === "registry"\) \{\s*fetchRegistryFiles\(\);\s*interval = setInterval\(\(\) => \{\s*fetchRegistryFiles\(\);\s*\}, 5000\);\s*\}/;
const newCode = `if (activeSuperTab === "registry") {
      fetchRegistryFiles(1, false, registrySearch);
    }`;

code = code.replace(regex, newCode);
fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Replaced useEffect for registry!");

