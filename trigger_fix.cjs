const fs = require('fs');
const path = require('path');
const http = require('http');

const dataDir = path.join(__dirname, 'data');
const pPath = path.join(dataDir, 'presensi_records.json');

const data = JSON.parse(fs.readFileSync(pPath, 'utf8'));

const postData = JSON.stringify({
  collection: "presensi_records",
  data: data
});

const options = {
  hostname: 'localhost',
  port: 3000,
  path: '/api/db/save',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  res.on('data', (chunk) => {
    console.log(`BODY: ${chunk}`);
  });
});

req.on('error', (e) => {
  console.error(`problem with request: ${e.message}`);
});

req.write(postData);
req.end();
