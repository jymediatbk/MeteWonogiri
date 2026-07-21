const fs = require("fs");
let content = fs.readFileSync("src/App.tsx", "utf8");

const oldStr = `  const [reviewLoading, setReviewLoading] = useState<Record<string, boolean>>({});`;
const newStr = `  const [reviewLoading, setReviewLoading] = useState<Record<string, boolean>>({});
  const [activeVerificationTab, setActiveVerificationTab] = useState<"Antrian" | "Hasil">("Antrian");`;

if(content.includes(oldStr)) {
  content = content.replace(oldStr, newStr);
  fs.writeFileSync("src/App.tsx", content);
  console.log("State added");
} else {
  console.log("Not found");
}
