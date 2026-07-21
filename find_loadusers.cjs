const fs = require('fs');
try {
  const files = fs.readdirSync('/.aistudio/artifacts/brain/584747e2-00b7-481e-83d2-9c18bc523195/.system_generated/logs/');
  console.log("Found in /", files);
} catch(e) {
  try {
    const files = fs.readdirSync('/root/.aistudio/artifacts/brain/584747e2-00b7-481e-83d2-9c18bc523195/.system_generated/logs/');
    console.log("Found in /root", files);
  } catch(e) {
    console.log("Not found anywhere.");
  }
}
