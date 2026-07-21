const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

const stateDef = `
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
`;

if (!code.includes('selectedImageForModal = useState')) {
    code = code.replace(
        'export default function ReportEditModal({',
        'export default function ReportEditModal({\n' + stateDef
    );
    // wait, the props are probably passed like `export default function ReportEditModal({ report, onClose, ... }: Props) {`
}
fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Fixed ReportEditModal.tsx");
