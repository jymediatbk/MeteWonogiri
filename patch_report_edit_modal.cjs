const fs = require('fs');
let code = fs.readFileSync('src/components/ReportEditModal.tsx', 'utf8');

if (!code.includes('import ImageViewerModal from "./ImageViewerModal";')) {
    code = code.replace(
        'import { FileIcon, Loader2, X, Download, Eye, ExternalLink } from "lucide-react";',
        'import { FileIcon, Loader2, X, Download, Eye, ExternalLink } from "lucide-react";\nimport ImageViewerModal from "./ImageViewerModal";'
    );
}

const stateDef = `
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
`;

if (!code.includes('selectedImageForModal')) {
    code = code.replace(
        'const [showConfirm, setShowConfirm] = useState(false);',
        'const [showConfirm, setShowConfirm] = useState(false);' + stateDef
    );
}

// Replace window.open(fotoData!, "_blank") with setSelectedImageForModal(fotoData!)
code = code.replace(
    /window\.open\((?:report\.)?fotoData!?, "_blank"\)/g,
    'setSelectedImageForModal(report.fotoData!)'
);

const modalJSX = `
      {selectedImageForModal && (
        <ImageViewerModal
          isOpen={true}
          onClose={() => setSelectedImageForModal(null)}
          imageUrl={selectedImageForModal}
          downloadName="Laporan_Foto.webp"
        />
      )}
`;

if (!code.includes('<ImageViewerModal') && code.includes('</div>\n    </div>\n  );')) {
    code = code.replace(
        '</div>\n    </div>\n  );',
        modalJSX + '\n</div>\n    </div>\n  );'
    );
}

fs.writeFileSync('src/components/ReportEditModal.tsx', code);
console.log("Patched ReportEditModal.tsx");
