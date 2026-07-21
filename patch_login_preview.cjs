const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Add lucide icons
const iconTarget = `  AlertCircle,
  Send,
  Plus,`;
const iconRep = `  AlertCircle,
  Send,
  Plus,
  Eye,
  EyeOff,`;

if(content.includes(iconTarget)) {
  content = content.replace(iconTarget, iconRep);
  console.log("Patched lucide imports");
} else {
  console.log("Failed to patch lucide imports");
}

// 2. Add state
const stateTarget = `  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState("");`;
const stateRep = `  const [passwordInput, setPasswordInput] = useState("");
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [authError, setAuthError] = useState("");`;

if(content.includes(stateTarget)) {
  content = content.replace(stateTarget, stateRep);
  console.log("Patched state");
} else {
  console.log("Failed to patch state");
}

// 3. Update input
const inputTarget = `                            <input
                              type="password"
                              required
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder="Masukkan sandi..."
                              className="w-full text-xs pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all bg-white"
                            />
                          </div>`;
const inputRep = `                            <input
                              type={showPasswordLogin ? "text" : "password"}
                              required
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder="Masukkan sandi..."
                              className="w-full text-xs pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition-all bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPasswordLogin(!showPasswordLogin)}
                              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                            >
                              {showPasswordLogin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>`;

if(content.includes(inputTarget)) {
  content = content.replace(inputTarget, inputRep);
  console.log("Patched input");
} else {
  console.log("Failed to patch input");
}

fs.writeFileSync('src/App.tsx', content);
