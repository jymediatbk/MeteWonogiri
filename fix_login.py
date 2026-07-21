import re

with open('src/App.tsx', 'r') as f:
    content = f.read()

start_str = "  // Auth processing via Browser-based Direct client-side logic (100% Serverless)"
end_str = "  const handleLogout = () => {"

start_idx = content.find(start_str)
end_idx = content.find(end_str)

if start_idx != -1 and end_idx != -1:
    new_str = """  // Auth processing via API
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput.trim(), password: passwordInput.trim() })
      });
      if (res.ok) {
        const data = await res.json();
        
        if (data.totpRequired) {
           setPendingOtpUser(data.user || { id: data.userId });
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
          safeStorageSetItem(`user_needs_change_password_${data.user.id}`, data.user.needsPasswordChange ? "true" : "false");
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

          const token = "offline_user_" + str(hash(found.id));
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
  };

"""
    updated_content = content[:start_idx] + new_str + content[end_idx:]
    with open('src/App.tsx', 'w') as f:
        f.write(updated_content)
    print("Success replacing handleLogin")
else:
    print("Could not find boundaries")

