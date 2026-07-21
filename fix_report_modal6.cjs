const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

const regex = /export default function ReportEditModal\(\{\s*const \[selectedImageForModal, setSelectedImageForModal\] = useState<string \| null>\(null\);\s*report, onClose, onSuccess, isReadonly = false \}: ReportEditModalProps\) \{/;
code = code.replace(regex, 'export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);');

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx part 6");
