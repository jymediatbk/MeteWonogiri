const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

const targetStr = "export default function ReportEditModal({  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null); report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {";
const replacementStr = "export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);";

if (code.includes(targetStr)) {
    code = code.replace(targetStr, replacementStr);
} else {
    // try exact character by character
    const idx = code.indexOf('const [selectedImageForModal, setSelectedImageForModal]');
    if (idx !== -1) {
        console.log("Found at idx", idx);
        // remove it from where it is and add it correctly.
        code = code.replace('  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null); ', '');
        code = code.replace('export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {', 'export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);');
    }
}

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx part 5");
