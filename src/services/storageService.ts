import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc, getDoc, onSnapshot, query, arrayUnion } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { firebaseConfig } from "../firebaseConfig";
import { Trainee } from "../types";
import { MOCK_TRAINEES, FLIGHT_TOPICS, SIMULATOR_TOPICS } from "../constants";

/**
 * שירות האחסון - אחראי על הקשר בין האפליקציה לענן של Firebase
 */

const isConfigValid = !!(firebaseConfig && firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("YOUR_"));

let app = null;
let db = null;
let storage = null;

try {
  if (isConfigValid) {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    storage = getStorage(app);
  }
} catch (error) {
  console.error("Firebase initialization failed:", error);
}


const COLLECTIONS = {
  TRAINEES: 'trainees',
  CONFIG: 'config'
};

export const StorageService = {
  isCloudEnabled: () => isConfigValid && db !== null,

  // העלאת קובץ לענן
  uploadFile: async (path: string, fileOrDataUrl: File | string, originalName?: string): Promise<string> => {
    if (!storage) {
      console.error("Storage not initialized.");
      throw new Error("Cloud storage is not initialized");
    }

    const UPLOAD_TIMEOUT_MS = 30000; // 30 seconds

    const uploadWithTimeout = <T>(promise: Promise<T>): Promise<T> => {
      return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error('UPLOAD_TIMEOUT')), UPLOAD_TIMEOUT_MS)
        )
      ]);
    };

    try {
      let blob: Blob | Uint8Array;
      let contentType = 'application/octet-stream';

      if (typeof fileOrDataUrl === 'string') {
        const response = await uploadWithTimeout(fetch(fileOrDataUrl));
        blob = await response.blob();
        contentType = blob.type;
      } else {
        blob = fileOrDataUrl;
        contentType = fileOrDataUrl.type || 'application/octet-stream';
      }

      // הוספת סיומת קובץ אם קיימת
      let finalPath = path;
      if (originalName && originalName.includes('.') && !path.includes('.')) {
        const ext = originalName.split('.').pop();
        if (ext) finalPath = `${path}.${ext}`;
      }

      console.log(`Uploading to ${finalPath} (type: ${contentType}, size: ${(blob as Blob).size} bytes)...`);
      const fileRef = ref(storage, finalPath);
      const metadata = { contentType };

      await uploadWithTimeout(uploadBytes(fileRef, blob, metadata));
      const url = await uploadWithTimeout(getDownloadURL(fileRef));
      console.log("Upload successful. URL:", url);
      return url;
    } catch (e: any) {
      console.error("Storage Upload Error:", e);
      if (e.message === 'UPLOAD_TIMEOUT') {
        throw new Error("העלאת הקובץ נכשלה: פג הזמן הקצוב (timeout). ייתכן שחוקי Firebase Storage חוסמים את ההעלאה — יש לוודא שהחוקים מוגדרים ל: allow read, write: if true;");
      }
      if (e.code === 'storage/unauthorized') {
        throw new Error("שגיאת הרשאות: אין הרשאת כתיבה לאחסון הענן. יש לוודא שחוקי ה-Firebase Storage מוגדרים כראוי (allow write: if true).");
      }
      if (e.code === 'storage/quota-exceeded') {
        throw new Error("שגיאה: מכסת האחסון בענן מלאה.");
      }
      throw new Error(`שגיאת העלאה: ${e.message}`);
    }
  },

  deleteFile: async (path: string) => {
    if (!storage) return;
    try {
      const fileRef = ref(storage, path);
      await deleteObject(fileRef);
    } catch (e) {
      console.error("Error deleting file:", e);
    }
  },

  // סניטציה של נתוני חניך - מבטיח שכל המערכים קיימים גם אם הם חסרים במסד הנתונים
  sanitizeTrainee: (data: any, id?: string): Trainee => {
    return {
      ...data,
      id: data.id || id || '',
      role: data.role || 'user',
      isApproved: data.isApproved ?? true,
      certificates: data.certificates || [],
      theoryTests: data.theoryTests || [],
      syllabus: data.syllabus || [],
      simulatorSyllabus: data.simulatorSyllabus || [],
      payments: data.payments || [],
      flightPackages: data.flightPackages || [],
      simulatorPackages: data.simulatorPackages || [],
      logbook: data.logbook || []
    };
  },

  // האזנה בזמן אמת לשינויים בחניכים
  subscribeToTrainees: (callback: (trainees: Trainee[]) => void, onError?: (error: Error) => void) => {
    if (!db) {
      callback(MOCK_TRAINEES.map(t => StorageService.sanitizeTrainee(t)));
      return () => { };
    }

    const traineesCol = collection(db, COLLECTIONS.TRAINEES);
    return onSnapshot(traineesCol, (snapshot) => {
      const trainees: Trainee[] = [];
      snapshot.forEach((doc) => {
        trainees.push(StorageService.sanitizeTrainee(doc.data(), doc.id));
      });

      callback(trainees);
    }, (error) => {
      console.error("Firestore Subscribe Error:", error);
      if (onError) {
        if (error.code === 'permission-denied') {
          onError(new Error("אין הרשאת גישה לנתוני Firestore. יש לוודא שה-Rules מוגדרים ל-allow read, write: if true."));
        } else {
          onError(new Error(`שגיאת סנכרון: ${error.message}`));
        }
      }
      // במקרה של שגיאה, נחזור לנתונים המדומים כדי שהאפליקציה לא תיתקע בטעינה
      callback(MOCK_TRAINEES.map(t => StorageService.sanitizeTrainee(t)));
    });
  },

  getTrainees: async (): Promise<Trainee[]> => {
    if (!db) return MOCK_TRAINEES.map(t => StorageService.sanitizeTrainee(t));
    try {
      const querySnapshot = await getDocs(collection(db, COLLECTIONS.TRAINEES));
      const trainees: Trainee[] = [];
      querySnapshot.forEach((doc) => {
        trainees.push(StorageService.sanitizeTrainee(doc.data(), doc.id));
      });
      return trainees;
    } catch (e: any) {
      console.error("Error getting trainees:", e);
      // Don't just return empty array if it's a permission error, let the caller know
      if (e.code === 'permission-denied') {
        throw new Error("אין הרשאת גישה לנתונים (Permission Denied). יש לוודא שחוקי ה-Firestore מוגדרים ל-allow read, write: if true.");
      }
      return [];
    }
  },

  saveTrainee: async (trainee: Trainee) => {
    if (!db) return;
    try {
      // Firebase doesn't allow undefined values, so we clean the object
      const cleanedData = JSON.parse(JSON.stringify(trainee));
      await setDoc(doc(db, COLLECTIONS.TRAINEES, trainee.id), cleanedData);
      console.log(`Saved trainee ${trainee.name} to cloud`);
    } catch (e: any) {
      console.error("Error saving trainee:", e);
      if (e.code === 'permission-denied') {
        throw new Error("שגיאת הרשאות: אין הרשאת כתיבה לענן. יש לוודא שחוקי ה-Firestore מוגדרים ל-allow read, write: if true.");
      }
      throw e;
    }
  },

  deleteTrainee: async (id: string) => {
    if (!db) return;
    try {
      await deleteDoc(doc(db, COLLECTIONS.TRAINEES, id));
    } catch (e) {
      console.error("Error deleting trainee:", e);
    }
  },

  getTopics: async (type: 'flight' | 'sim'): Promise<string[]> => {
    if (!db) return type === 'flight' ? FLIGHT_TOPICS : SIMULATOR_TOPICS;
    try {
      const docRef = doc(db, COLLECTIONS.CONFIG, type);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data().topics;
      } else {
        const defaultTopics = type === 'flight' ? FLIGHT_TOPICS : SIMULATOR_TOPICS;
        await StorageService.saveTopics(type, defaultTopics);
        return defaultTopics;
      }
    } catch (e) {
      return type === 'flight' ? FLIGHT_TOPICS : SIMULATOR_TOPICS;
    }
  },

  saveTopics: async (type: 'flight' | 'sim', topics: string[]) => {
    if (!db) return;
    try {
      const cleanedTopics = JSON.parse(JSON.stringify(topics));
      await setDoc(
        doc(db, COLLECTIONS.CONFIG, type),
        { topics: cleanedTopics },
        { merge: true }
      );
    } catch (e) {
      console.error("Error saving topics:", e);
    }
  }
};