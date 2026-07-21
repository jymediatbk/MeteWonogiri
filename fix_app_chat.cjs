const fs = require('fs');
let appCode = fs.readFileSync('src/App.tsx', 'utf8');

appCode = appCode.replace(
    'import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc } from "firebase/firestore";',
    'import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc, updateDoc } from "firebase/firestore";'
);

const markAllReadRegex = /const markAllChatsAsRead = \(\) => \{[\s\S]*?saveChatMessages\(updated\);\s*setChatMessages\(updated\);\s*\};/;
const markAllReadReplacement = `const markAllChatsAsRead = () => {
    const myId = isSuperadmin ? "superadmin" : currentUser?.id || "unknown";
    if (myId === "unknown") return;

    const updated = chatMessages.map((msg) => {
      const isGroup = msg.recipientId === "group" || !msg.recipientId;
      const isDirect = msg.recipientId === myId;
      if (
        (isGroup || isDirect) &&
        !msg.readBy?.includes(myId) &&
        msg.userId !== myId
      ) {
        if (isGroup) {
          if (
            !isSuperadmin &&
            currentUser?.jabatan === "Pegawai Pendukung" &&
            !msg.isForPegawaiPendukungOnly
          ) {
            return msg;
          }
          if (
            (isSuperadmin || currentUser?.jabatan !== "Pegawai Pendukung") &&
            msg.isForPegawaiPendukungOnly
          ) {
            return msg;
          }
        }
        return {
          ...msg,
          readBy: [...(msg.readBy || []), myId],
        };
      }
      return msg;
    });

    updated.forEach(msg => {
        const originalMsg = chatMessages.find(m => m.id === msg.id);
        if (originalMsg && originalMsg.readBy?.length !== msg.readBy?.length) {
            updateDoc(doc(db, "messages", msg.id), { readBy: msg.readBy }).catch(e => console.error(e));
        }
    });

    saveChatMessages(updated);
    setChatMessages(updated);
  };`;

appCode = appCode.replace(markAllReadRegex, markAllReadReplacement);

const autoMarkReadRegex = /const hasChanges = updated\.some\(\(msg, idx\) => \{[\s\S]*?setChatMessages\(updated\);\s*\}\s*\}/;
const autoMarkReadReplacement = `const hasChanges = updated.some((msg, idx) => {
        const originalMsg = chatMessages[idx];
        return originalMsg && originalMsg.readBy?.length !== msg.readBy?.length;
      });

      if (hasChanges) {
        updated.forEach(msg => {
            const originalMsg = chatMessages.find(m => m.id === msg.id);
            if (originalMsg && originalMsg.readBy?.length !== msg.readBy?.length) {
                updateDoc(doc(db, "messages", msg.id), { readBy: msg.readBy }).catch(e => console.error(e));
            }
        });
        saveChatMessages(updated);
        setChatMessages(updated);
      }
    }`;

appCode = appCode.replace(autoMarkReadRegex, autoMarkReadReplacement);

fs.writeFileSync('src/App.tsx', appCode, 'utf8');
