const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const loginStart = content.indexOf('  const handleLogin = async (e: React.FormEvent) => {');
const loginEnd = content.indexOf('  const handleLogout = async () => {');

console.log("loginStart", loginStart);
console.log("loginEnd", loginEnd);
