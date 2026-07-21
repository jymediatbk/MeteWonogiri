const http = require('http');
http.get('http://localhost:3000/api/db/load?collection=reports', (res) => {
  let rawData = '';
  res.on('data', (chunk) => { rawData += chunk; });
  res.on('end', () => {
    const parsed = JSON.parse(rawData);
    const reports = parsed.data;
    const jsReports = reports.filter(r => r.authorRole === 'Jagat saksana' && !r._deleted);
    console.log("Remaining JS reports:", jsReports.length);
  });
});
