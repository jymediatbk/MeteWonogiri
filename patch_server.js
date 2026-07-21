const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const targetFunction = `  app.get("/api/superadmin/registry-files", async (req, res) => {`;
if (code.includes(targetFunction)) {
  console.log("Found registry-files endpoint.");
}
