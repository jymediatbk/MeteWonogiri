const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

if (!code.includes('import ImageViewerModal from "./ImageViewerModal";')) {
    code = code.replace(
        'import { FileIcon, ExternalLink } from "lucide-react";',
        'import { FileIcon, ExternalLink } from "lucide-react";\nimport ImageViewerModal from "./ImageViewerModal";'
    );
    // Might not have that exact import line. Let's try another one.
    if (!code.includes('import ImageViewerModal')) {
         code = code.replace(
             'import { uploadFileToCloud } from "../utils/storageClient";',
             'import { uploadFileToCloud } from "../utils/storageClient";\nimport ImageViewerModal from "./ImageViewerModal";'
         );
    }
}

const stateDef = `
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
`;

if (!code.includes('selectedImageForModal')) {
    code = code.replace(
        'const [maintenanceBypass, setMaintenanceBypass] = useState(false);',
        'const [maintenanceBypass, setMaintenanceBypass] = useState(false);' + stateDef
    );
}

// Replace window.open(p.fileUrl, "_blank")
code = code.replace(
    /window\.open\(p\.fileUrl, "_blank"\)/g,
    'setSelectedImageForModal(p.fileUrl)'
);

// Note: item.itemData.fileUrl might be a document or an image.
// Let's check what itemData.fileUrl is used for.
// It's in arsip or gallery probably. If it's an image, we can use modal.
// But window.open(item.itemData.fileUrl, "_blank") is fine if it's general file.
// Let's leave item.itemData.fileUrl alone for now or patch it conditionally.

const modalJSX = `
      {selectedImageForModal && (
        <ImageViewerModal
          isOpen={true}
          onClose={() => setSelectedImageForModal(null)}
          imageUrl={selectedImageForModal}
          downloadName="Foto.webp"
        />
      )}
`;

if (!code.includes('<ImageViewerModal') && code.includes('</div>\n    </div>\n  );')) {
    // Find the last return
    const lastReturnIdx = code.lastIndexOf('</div>\n    </div>\n  );');
    if (lastReturnIdx !== -1) {
        code = code.slice(0, lastReturnIdx) + modalJSX + '\n' + code.slice(lastReturnIdx);
    }
}

fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Patched SuperadminDashboard.tsx");
