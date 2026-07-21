const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Remove the state from useIsMobile
code = code.replace(
  '  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);\n\n  useEffect(() => {',
  '\n  useEffect(() => {'
);

// Inject the state into App component
if (code.includes('const [isMobile, setIsMobile] = useState(false);') && code.indexOf('const [isMobile, setIsMobile] = useState(false);') > code.indexOf('export default function App()')) {
    // Wait, let's just find the start of App function
    // 'export default function App() {'
    code = code.replace(
        'export default function App() {\n',
        'export default function App() {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);\n'
    );
} else {
    // Or just after 'export default function App() {'
    code = code.replace(
        'export default function App() {',
        'export default function App() {\n  const [selectedImageForModal, setSelectedImageForModal] = useState<string | null>(null);'
    );
}

fs.writeFileSync('src/App.tsx', code);
console.log("Fixed App.tsx state location");
