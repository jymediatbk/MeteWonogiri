const fs = require('fs');
let code = fs.readFileSync('src/components/SuperadminDashboard.tsx', 'utf8');

const regex1 = /const \[registryFiles, setRegistryFiles\] = useState<\s*Array<\{\s*url: string;\s*context: string;\s*itemName: string;\s*authorName: string;\s*\}>\s*>\(\[\]\);\s*const \[isFetchingRegistry, setIsFetchingRegistry\] = useState\(false\);/;

const newCode1 = `const [registryFiles, setRegistryFiles] = useState<
    Array<{
      url: string;
      context: string;
      itemName: string;
      authorName: string;
    }>
  >([]);
  const [isFetchingRegistry, setIsFetchingRegistry] = useState(false);
  const [registryPage, setRegistryPage] = useState(1);
  const [registrySearch, setRegistrySearch] = useState("");
  const [registryHasMore, setRegistryHasMore] = useState(false);
  const [registryTotal, setRegistryTotal] = useState(0);`;

code = code.replace(regex1, newCode1);

const regex2 = /const fetchRegistryFiles = async \(\) => \{[\s\S]*?finally \{\s*setIsFetchingRegistry\(false\);\s*\}\s*\};/;

const newCode2 = `const fetchRegistryFiles = async (page = 1, append = false, query = registrySearch) => {
    setIsFetchingRegistry(true);
    try {
      const token = localStorage.getItem("mete_wonogiri_session_token");
      const res = await fetch(\`/api/superadmin/registry-files?page=\${page}&limit=25&search=\${encodeURIComponent(query)}\`, {
        headers: { ...(token ? { Authorization: \`Bearer \${token}\` } : {}) },
      });
      if (res.ok) {
        const data = await res.json();
        if (append) {
          setRegistryFiles(prev => [...prev, ...(data.registry || [])]);
        } else {
          setRegistryFiles(data.registry || []);
        }
        setRegistryHasMore(data.hasMore);
        setRegistryTotal(data.total);
        setRegistryPage(page);
      }
    } catch (err) {
      console.error("Failed to fetch registry files", err);
    } finally {
      setIsFetchingRegistry(false);
    }
  };

  const handleSearchRegistry = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRegistryFiles(1, false, registrySearch);
  };`;

code = code.replace(regex2, newCode2);
fs.writeFileSync('src/components/SuperadminDashboard.tsx', code);
console.log("Replaced frontend state logic!");

