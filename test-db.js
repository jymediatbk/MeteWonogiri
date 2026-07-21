import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(fs.readFileSync("firebase-applet-config.json", "utf-8"));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
  const q = query(collection(db, "reports"), where("authorRole", "==", "Jagat saksana"));
  const snapshot = await getDocs(q);
  const reports = snapshot.docs.map(d => ({id: d.id, ...d.data()}));
  
  reports.forEach(r => {
    console.log(`Report ID: ${r.id}, Author: ${r.authorName}, Judul: ${r.judul}, FotoSize: ${r.fotoData ? r.fotoData.length : 0}`);
  });
  process.exit(0);
}
check();
