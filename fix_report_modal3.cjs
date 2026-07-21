const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

code = code.replace(
    /export default function ReportEditModal\(\{([\s\S]*?)const \[selectedImageForModal, setSelectedImageForModal\] = useState<string \| null>\(null\); (report, onClose, onSuccess, isReadonly = false \}: ReportEditModalProps\) \{)/g,
    'export default function ReportEditModal({ $1$2\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);'
);

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx part 3");
