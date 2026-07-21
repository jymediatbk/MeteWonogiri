const fs = require('fs');
let content = fs.readFileSync('src/components/ResetPasswordModal.tsx', 'utf8');

content = content.replace('import { loadSuperadminConfig } from "../utils/storage";', '');
content = content.replace('const config = loadSuperadminConfig();', 'const configStr = localStorage.getItem("mete_wonogiri_superadmin"); const config = configStr ? JSON.parse(configStr) : {};');

fs.writeFileSync('src/components/ResetPasswordModal.tsx', content, 'utf8');
