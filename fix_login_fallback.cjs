const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `  // Auth processing via API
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

const newStr = `  // Auth processing via API with Offline Fallback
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
      console.warn("Server unreachable, falling back to local storage cache.");
      try {
        const normalizedUser = usernameInput.trim().toLowerCase();
        let liveUsers = [];
        const raw = localStorage.getItem("mete_wonogiri_users");
        if (raw) liveUsers = JSON.parse(raw);
        
        const found = liveUsers.find(
          (u) => u && u._deleted !== true && (u.username.toLowerCase() === normalizedUser || u.email.toLowerCase() === normalizedUser) && u.passwordHash === passwordInput
        );

        if (found) {
          if (found.totpEnabled && found.totpSecret) {
            setPendingOtpUser(found);
            setOtpCodeInput("");
            setAuthError("");
            return;
          }

          const token = "offline_user_" + Math.random().toString(36).substring(2);
          safeStorageSetItem("mete_wonogiri_session_token", token);
          safeStorageSetItem("sa_logged_in", "false");
          safeStorageSetItem("current_user_id", found.id);
          setCurrentUser(found);
          setIsSuperadmin(false);
          setProfileName(found.namaLengkap);
          setProfileEmail(found.email);
          setProfileDivisi(found.divisi || "");
          setProfileImage(getProfileUrl(found));
          setUsernameInput("");
          setPasswordInput("");
          setAuthError("");
          setActiveTab("dashboard");
          syncDataFromStorage();
        } else {
          setAuthError("Gagal terhubung ke server dan kredensial offline tidak ditemukan.");
        }
      } catch (e) {
        setAuthError("Gagal terhubung ke server untuk masuk.");
      }
    }
  };`;

if(content.includes('// Auth processing via API')) {
    const updated = content.replace(targetStr, newStr);
    fs.writeFileSync('src/App.tsx', updated);
    console.log("Replaced handleLogin with offline fallback");
} else {
    console.log("Could not find target handleLogin string");
}
