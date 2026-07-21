const fs = require('fs');
let content = fs.readFileSync('src/utils/storage.ts', 'utf8');

const regex = /export const fetchFromFirestore = async \(collectionName: string\): Promise<any> => \{[\s\S]*?return null;\s*\};/m;

const replacement = `export const fetchFromFirestore = async (collectionName: string): Promise<any> => {
  try {
    const response = await fetch(\`/api/db/load?collection=\${collectionName}\`);
    if (response.ok) {
      const result = await response.json();
      if (result && result.data !== null && result.data !== undefined) {
        return result.data;
      }
    }
    return null;
  } catch (error) {
    console.warn(\`[API Fetch Error] Failed for '\${collectionName}':\`, error);
    return null;
  }
};`;

content = content.replace(regex, replacement);
fs.writeFileSync('src/utils/storage.ts', content, 'utf8');
