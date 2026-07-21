const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

if (!code.includes('import ImageViewerModal from "./components/ImageViewerModal";')) {
    code = code.replace(
        'import Header from "./components/Header";',
        'import Header from "./components/Header";\nimport ImageViewerModal from "./components/ImageViewerModal";'
    );
}

const stateDef = `
  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);
`;

if (code.includes('const [isMobile, setIsMobile] = useState(false);') && !code.includes('selectedImageForModal')) {
    code = code.replace(
        'const [isMobile, setIsMobile] = useState(false);',
        'const [isMobile, setIsMobile] = useState(false);' + stateDef
    );
}

// Replace window.open(rep.fotoData!, "_blank") with setSelectedImageForModal(rep.fotoData!)
code = code.replace(
    'window.open(rep.fotoData!, "_blank")',
    'setSelectedImageForModal(rep.fotoData!)'
);

code = code.replace(
    'window.open(\n                                                rep.fotoData!,\n                                                "_blank",\n                                              )',
    'setSelectedImageForModal(rep.fotoData!)'
);

// Add the ImageViewerModal to the global rendering area (e.g. near MaintenancePage)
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

if (!code.includes('<ImageViewerModal') && code.includes('{/* Global Application Confirm Dialog */}')) {
    code = code.replace(
        '{/* Global Application Confirm Dialog */}',
        modalJSX + '\n      {/* Global Application Confirm Dialog */}'
    );
}

fs.writeFileSync('src/App.tsx', code);
console.log("Patched App.tsx with ImageViewerModal");
