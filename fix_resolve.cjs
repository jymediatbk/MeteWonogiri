const fs = require('fs');
let content = fs.readFileSync('src/utils/storage.ts', 'utf8');
content = content.replace(
  'export const resolveProfileImage = (user: any) => user?.fotoProfile || getAvatarSvg(user?.namaLengkap?.charAt(0) || "U", "#f97316");',
  'export const resolveProfileImage = (imageUrl: string | null | undefined, name: string) => imageUrl || getAvatarSvg(name?.charAt(0) || "U", "#f97316");'
);
fs.writeFileSync('src/utils/storage.ts', content, 'utf8');
