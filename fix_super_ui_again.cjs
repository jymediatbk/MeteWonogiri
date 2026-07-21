const fs = require('fs');
let lines = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8').split('\n');

// Find line 3175 which is `) : (`
let line3175 = -1;
for (let i = 3150; i < 3200; i++) {
    if (lines[i] && lines[i].includes(") : (") && lines[i+1].includes("<table")) {
        line3175 = i;
        break;
    }
}

if (line3175 !== -1) {
    lines.splice(line3175 + 1, 0, '                  <>');
}

// Find line 3256 and remove it? Wait, 3256 has `                </>` 
let line3256 = -1;
for (let i = 3200; i < 3300; i++) {
    if (lines[i] && lines[i].includes("</>") && lines[i+1] && lines[i+1].includes(")}")) {
        line3256 = i;
        break;
    }
}

// Just checking if we found them
console.log("line3175", line3175);
console.log("line3256", line3256);

if (line3175 !== -1 && line3256 !== -1) {
    fs.writeFileSync('src/components/SuperadminDashboard.tsx', lines.join('\n'));
    console.log("Fixed UI syntax again!");
}

