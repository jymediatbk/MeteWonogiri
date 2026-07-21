const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `  // Verify login TOTP Code via browser cryptography (100% Serverless)
  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    if (!pendingOtpUser) return;

    try {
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

      const found = liveUsers.find((u: any) => u && u.id === pendingOtpUser.id);
      if (!found || !found.totpSecret) {
        setAuthError("User tidak ditemukan atau belum mengaktifkan TOTP.");
        return;
      }

      const isValid = await verifyTOTPClient(found.totpSecret, otpCodeInput);

      if (isValid) {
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

        setPendingOtpUser(null);
        setOtpCodeInput("");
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
        setAuthError("Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa. Silakan periksa kembali aplikasi Anda.");
      }
    } catch (err) {
      setAuthError("Gagal memverifikasi OTP.");
    }
  };`;

const newStr = `  // Verify login TOTP Code via API
  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    requestFullscreenMobile();
    setAuthError("");
    if (!pendingOtpUser) return;

    try {
      const res = await fetch("/api/auth/verify-totp", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({ userId: pendingOtpUser.id, otpCode: otpCodeInput })
      });
      
      if (res.ok) {
        const data = await res.json();
        safeStorageSetItem("mete_wonogiri_session_token", data.token);
        safeStorageSetItem("sa_logged_in", "false");
        safeStorageSetItem("current_user_id", pendingOtpUser.id);
        safeStorageSetItem(
          \`user_needs_change_password_\${pendingOtpUser.id}\`,
          data.user?.needsPasswordChange ? "true" : "false",
        );
        setForcePasswordChangeNeeded(data.user?.needsPasswordChange || false);
        setCurrentUser(data.user || pendingOtpUser);
        setIsSuperadmin(false);
        setProfileName(data.user?.namaLengkap || pendingOtpUser.namaLengkap);
        setProfileEmail(data.user?.email || pendingOtpUser.email);
        setProfileDivisi(data.user?.divisi || pendingOtpUser.divisi || "");
        setProfileImage(getProfileUrl(data.user || pendingOtpUser));
        setProfileNip(data.user?.nip || pendingOtpUser.nip || "");
        setProfileNomorPhone(data.user?.nomorPhone || pendingOtpUser.nomorPhone || "");
        setProfilePangkatGolongan(data.user?.pangkatGolongan || pendingOtpUser.pangkatGolongan || "");

        setPendingOtpUser(null);
        setOtpCodeInput("");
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
        const errObj = await res.json();
        setAuthError(errObj.error || "Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa.");
      }
    } catch (err) {
      setAuthError("Gagal terhubung ke server untuk memverifikasi OTP.");
    }
  };`;

if(content.includes('const handleVerifyLoginOtp = async (e: React.FormEvent) => {')) {
    const updated = content.replace(targetStr, newStr);
    fs.writeFileSync('src/App.tsx', updated);
    console.log("Replaced handleVerifyLoginOtp");
} else {
    console.log("Could not find target handleVerifyLoginOtp string");
}

