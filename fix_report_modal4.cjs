const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

code = code.replace(
    'export default function ReportEditModal({  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null); report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {',
    'export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);'
);

// If there's new lines
code = code.replace(
    'export default function ReportEditModal({\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null); report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {',
    'export default function ReportEditModal({ report, onClose, onSuccess, isReadonly = false }: ReportEditModalProps) {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);'
);

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx part 4");
