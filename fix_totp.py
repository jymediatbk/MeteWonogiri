import re

with open('src/App.tsx', 'r') as f:
    content = f.read()

start_str = "  // Verify login TOTP Code via browser cryptography (100% Serverless)"
end_str = "  const fetchAllFromApi = async () => {"

start_idx = content.find(start_str)
end_idx = content.find(end_str)

if start_idx != -1 and end_idx != -1:
    new_str = """  // Verify login TOTP Code via API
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
        safeStorageSetItem(`user_needs_change_password_${pendingOtpUser.id}`, data.user?.needsPasswordChange ? "true" : "false");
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
          fetchAllFromApi().catch((e) => console.warn("Polling failed (maybe maintenance)", e)),
          fetchNonCoreCollections(),
        ]);
        syncDataFromStorage();
      } else {
        const errObj = await res.json();
        setAuthError(errObj.error || "Kode aplikasi Authenticator (TOTP) salah atau kedaluwarsa.");
      }
    } catch (err) {
      console.warn("Falling back to local TOTP cache...");
      try {
        let liveUsers = [];
        const raw = localStorage.getItem("mete_wonogiri_users");
        if (raw) liveUsers = JSON.parse(raw);
        const found = liveUsers.find((u) => u && u.id === pendingOtpUser.id);
        if (!found || !found.totpSecret) {
          setAuthError("User tidak ditemukan atau belum mengaktifkan TOTP.");
          return;
        }
        
        // Dynamic import verifyTOTPClient is complex without async import inside here,
        // let's assume it fails if offline for TOTP. It's safer.
        setAuthError("Gagal terhubung ke server untuk memverifikasi OTP.");
      } catch(e) {
        setAuthError("Gagal terhubung ke server untuk memverifikasi OTP.");
      }
    }
  };

"""
    updated_content = content[:start_idx] + new_str + content[end_idx:]
    with open('src/App.tsx', 'w') as f:
        f.write(updated_content)
    print("Success replacing handleVerifyLoginOtp")
else:
    print("Could not find boundaries")

