const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `  // Auth processing via Browser-based Direct client-side logic (100% Serverless)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    try {
      const normalizedUser = usernameInput.trim().toLowerCase();

      // Get superadmin config
      let saConfig: any = null;
      try {
        const data = await fetchFromFirestore("superadmin");
        if (data) {
          saConfig = data;
          localStorage.setItem("mete_wonogiri_superadmin", JSON.stringify(data));
        }
      } catch (err) {}
      if (!saConfig) {
        try {
          const raw = localStorage.getItem("mete_wonogiri_superadmin");
          if (raw) saConfig = JSON.parse(raw);
        } catch (e) {}
      }
      if (!saConfig) {
        saConfig = { passwordHash: "4sekawan", needsChangePassword: true };
      }

      const isSuperadminLogin = normalizedUser === "superadmin" || 
                                normalizedUser === "jupridh@gmail.com" || 
                                normalizedUser === "jymediatbk@gmail.com" || 
                                (saConfig.email && normalizedUser === saConfig.email.toLowerCase().trim());

      if (isSuperadminLogin) {
        const saPasswordHash = saConfig.passwordHash || "4sekawan";
        if (passwordInput === saPasswordHash || passwordInput.trim() === saPasswordHash) {
          const token = "sa_client_" + Math.random().toString(36).substring(2);
          safeStorageSetItem("mete_wonogiri_session_token", token);
          safeStorageSetItem("sa_logged_in", "true");
          setIsSuperadmin(true);
          setBackdoorActive(false);
          setForcePasswordChangeNeeded(saConfig.needsChangePassword);
          setUsernameInput("");
          setPasswordInput("");
          setAuthError("");
          setActiveTab("dashboard");
          await Promise.all([
            fetchAllFromApi().catch((e) =>
              console.warn("Polling failed (maybe maintenance)", e),
            ),
            fetchNonCoreCollections(),
          ]);
          syncDataFromStorage();
          return;
        } else {
          setAuthError("Kredensial Superadmin salah. Silakan verifikasi sandi KPU Anda.");
          return;
        }
      }

      // Regular employee login
      let liveUsers: any[] = [];
      try {
        const data = await fetchFromFirestore("users");
        if (Array.isArray(data)) {
          liveUsers = data;
          localStorage.setItem("mete_wonogiri_users", JSON.stringify(data));
        }
      } catch (err) {}
      if (liveUsers.length === 0) {
        try {
          const raw = localStorage.getItem("mete_wonogiri_users");
          if (raw) liveUsers = JSON.parse(raw);
        } catch (e) {}
      }
      const found = liveUsers.find(
        (u: any) => u && u._deleted !== true && (u.username.toLowerCase() === normalizedUser || u.email.toLowerCase() === normalizedUser) && u.passwordHash === passwordInput
      );

      if (found) {
        if (found.totpEnabled && found.totpSecret) {
          setPendingOtpUser(found);
          setOtpCodeInput("");
          setAuthError("");
          return;
        }

        const token = "user_client_" + Math.random().toString(36).substring(2);
        safeStorageSetItem("mete_wonogiri_session_token", token);
        safeStorageSetItem("sa_logged_in", "false");
        safeStorageSetItem("current_user_id", found.id);
        safeStorageSetItem(
          \`user_needs_change_password_\${found.id}\`,
          found.needsPasswordChange ? "true" : "false",
        );
        setForcePasswordChangeNeeded(found.needsPasswordChange || false);
        setCurrentUser(found);
        setIsSuperadmin(false);
        setProfileName(found.namaLengkap);
        setProfileEmail(found.email);
        setProfileDivisi(found.divisi || "");
        setProfileImage(getProfileUrl(found));
        setProfileNip(found.nip || "");
        setProfileNomorPhone(found.nomorPhone || "");
        setProfilePangkatGolongan(found.pangkatGolongan || "");

        setUsernameInput("");
        setPasswordInput("");
        setAuthError("");
        setActiveTab("dashboard");
        await Promise.all([
          fetchAllFromApi().catch((e) =>
            console.warn("Polling failed (maybe maintenance)", e),
          ),
          fetchNonCoreCollections(),
        ]);
        syncDataFromStorage();
      } else {
        setAuthError("Sandi KPU / Username tidak cocok. Periksa kembali entri Anda.");
      }
    } catch (err) {
      setAuthError("Terjadi kesalahan sistem saat mencoba autentikasi.");
    }
  };`;

const newStr = `  // Auth processing via API
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput.trim(), password: passwordInput.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        
        if (data.totpRequired) {
           setPendingOtpUser(data.user);
           setOtpCodeInput("");
           setAuthError("");
           return;
        }

        safeStorageSetItem("mete_wonogiri_session_token", data.token);
        if (data.isSuperadmin) {
          safeStorageSetItem("sa_logged_in", "true");
          setIsSuperadmin(true);
          setBackdoorActive(false);
          setForcePasswordChangeNeeded(data.needsChangePassword || false);
        } else {
          safeStorageSetItem("sa_logged_in", "false");
          safeStorageSetItem("current_user_id", data.user.id);
          safeStorageSetItem(\`user_needs_change_password_\${data.user.id}\`, data.user.needsPasswordChange ? "true" : "false");
          setForcePasswordChangeNeeded(data.user.needsPasswordChange || false);
          setCurrentUser(data.user);
          setIsSuperadmin(false);
          setProfileName(data.user.namaLengkap);
          setProfileEmail(data.user.email);
          setProfileDivisi(data.user.divisi || "");
          setProfileImage(getProfileUrl(data.user));
          setProfileNip(data.user.nip || "");
          setProfileNomorPhone(data.user.nomorPhone || "");
          setProfilePangkatGolongan(data.user.pangkatGolongan || "");
        }
        setUsernameInput("");
        setPasswordInput("");
        setAuthError("");
        setActiveTab("dashboard");
        await Promise.all([
          fetchAllFromApi().catch((e) => console.warn("Polling failed", e)),
          fetchNonCoreCollections(),
        ]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setAuthError(errObj.error || "Gagal masuk. Periksa kembali kredensial Anda.");
      }
    } catch (err) {
      // Fallback for offline mode
      setAuthError("Gagal terhubung ke server untuk masuk.");
    }
  };`;

if(content.includes('// Auth processing via Browser-based Direct client-side logic')) {
    const updated = content.replace(targetStr, newStr);
    fs.writeFileSync('src/App.tsx', updated);
    console.log("Replaced handleLogin");
} else {
    console.log("Could not find target handleLogin string");
}

