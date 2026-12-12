import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  doc,
  getDoc,
  getFirestore as getFirestoreLite,
} from 'firebase/firestore/lite';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const dbLite = getFirestoreLite(app, firebaseConfig.firestoreDatabaseId);

export async function testPublicConnection(): Promise<void> {
  try {
    await getDoc(doc(dbLite, 'settings', 'public'));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('the client is offline') ||
        error.message.includes('Failed to fetch') ||
        error.message.includes('NetworkError'))
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  testPublicConnection();
}
