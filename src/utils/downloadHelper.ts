export const downloadImageFromUrl = async (url: string, filename: string) => {
  try {
    if (url.startsWith("data:")) {
      const arr = url.split(',');
      const mimeMatch = arr[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(objectUrl);
      document.body.removeChild(a);
      return;
    }

    let fetchUrl = url;
    // Jika URL adalah external link, gunakan proxy backend kita untuk bypass CORS
    if (url.startsWith("http")) {
      fetchUrl = `/api/file/download?url=${encodeURIComponent(url)}&nama=${encodeURIComponent(filename)}`;
    }

    const response = await fetch(fetchUrl);
    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`Fetch failed: ${response.status} - ${errorText.substring(0, 50)}`);
      throw new Error(`Gagal mengunduh: File tidak tersedia atau telah dihapus.`);
    }
    const blob = await response.blob();
    const objectUrl = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(objectUrl);
    document.body.removeChild(a);
  } catch (error: any) {
    if (error?.message && error.message.includes("Gagal mengunduh")) {
      alert(error.message);
    } else {
      console.warn("Mencoba membuka di tab baru...");
      try {
        window.open(url, "_blank");
      } catch (e) {
        // Ignore window open errors
      }
    }
  }
};
