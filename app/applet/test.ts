import fs from "fs";
console.log(process.cwd());
console.log(fs.readdirSync("."));
console.log(fs.existsSync("data") ? fs.readdirSync("data") : "No data dir");
