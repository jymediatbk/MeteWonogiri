const fs = require('fs');
const file = 'src/utils/storage.ts';
let code = fs.readFileSync(file, 'utf8');
code = code.replace(
  'export const loadCustomLogo = (): string | null => safeGetItem("mete_wonogiri_custom_logo");',
  `export const loadCustomLogo = (): string | null => {
  const custom = safeGetItem("mete_wonogiri_custom_logo");
  if (custom) return custom;
  const active = safeGetItem("mete_wonogiri_active_logo");
  if (active) {
    try {
      const parsed = JSON.parse(active);
      if (parsed && parsed.value) return parsed.value;
    } catch(e) {
      return active;
    }
  }
  return null;
};`
);
fs.writeFileSync(file, code);
