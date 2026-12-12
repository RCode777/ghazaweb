import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore/lite';
import { dbLite } from './firebasePublic';
import {
  ALLOWED_CONTACT_TOPICS,
  cleanText,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_COACHES,
  DEFAULT_GALLERY,
  DEFAULT_MERCH,
  DEFAULT_PLAYERS_COUNT,
  DEFAULT_SCHEDULE_TYPES,
  DEFAULT_SCHEDULES,
  DEFAULT_SPONSORS,
  generateDocId,
} from './defaultAcademyData';

function isOfflineOrNetworkError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('could not reach cloud firestore')
  );
}

function getDefaultPublicData() {
  return {
    seeded: false,
    playersCount: DEFAULT_PLAYERS_COUNT,
    scheduleTypes: [...DEFAULT_SCHEDULE_TYPES],
    schedules: DEFAULT_SCHEDULES,
    coaches: DEFAULT_COACHES,
    gallery: DEFAULT_GALLERY,
    sponsors: DEFAULT_SPONSORS,
    merch: DEFAULT_MERCH,
    achievements: DEFAULT_ACHIEVEMENTS,
  };
}

export const ghazaFirebase = {
  async fetchPublicData() {
    let playersCount = DEFAULT_PLAYERS_COUNT;
    let scheduleTypes = [...DEFAULT_SCHEDULE_TYPES];
    let seeded = false;

    try {
      const settingsSnap = await getDoc(doc(dbLite, 'settings', 'public'));
      if (settingsSnap.exists()) {
        const sData = settingsSnap.data();
        seeded = Boolean(sData.seeded);
        if (typeof sData.playersCount === 'number' && Number.isInteger(sData.playersCount)) {
          playersCount = sData.playersCount;
        }
        if (Array.isArray(sData.scheduleTypes) && sData.scheduleTypes.length > 0) {
          scheduleTypes = sData.scheduleTypes
            .map((t) => cleanText(t, 40))
            .filter((t) => t.length >= 2)
            .slice(0, 20);
        }
      }
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        console.warn('Firestore sedang offline; menampilkan data bawaan akademi sementara.');
        return getDefaultPublicData();
      }
      throw error;
    }

    async function readSorted(colName: string) {
      try {
        const q = query(collection(dbLite, colName), orderBy('sortOrder', 'asc'), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      } catch (error) {
        if (isOfflineOrNetworkError(error)) {
          return null;
        }
        throw error;
      }
    }

    const [schedulesRaw, coachesRaw, galleryRaw, sponsorsRaw, merchRaw, achievementsRaw] = await Promise.all([
      readSorted('schedules'),
      readSorted('coaches'),
      readSorted('gallery'),
      readSorted('sponsors'),
      readSorted('merch'),
      readSorted('achievements'),
    ]);

    if (
      schedulesRaw === null ||
      coachesRaw === null ||
      galleryRaw === null ||
      sponsorsRaw === null ||
      merchRaw === null ||
      achievementsRaw === null
    ) {
      return getDefaultPublicData();
    }

    const hasAnyDocs =
      seeded ||
      schedulesRaw.length > 0 ||
      coachesRaw.length > 0 ||
      galleryRaw.length > 0 ||
      sponsorsRaw.length > 0 ||
      merchRaw.length > 0 ||
      achievementsRaw.length > 0;

    if (!hasAnyDocs) {
      return getDefaultPublicData();
    }

    return {
      seeded: hasAnyDocs,
      playersCount,
      scheduleTypes,
      schedules: schedulesRaw,
      coaches: coachesRaw,
      gallery: galleryRaw,
      sponsors: sponsorsRaw,
      merch: merchRaw,
      achievements: achievementsRaw,
    };
  },

  async submitContactMessage(payload: {
    name?: string;
    contact?: string;
    topic?: string;
    message?: string;
  }) {
    const name = cleanText(payload.name, 80);
    const contact = cleanText(payload.contact, 100);
    const rawTopic = cleanText(payload.topic, 60);
    const topic = (ALLOWED_CONTACT_TOPICS as readonly string[]).includes(rawTopic)
      ? rawTopic
      : 'Pendaftaran Trial Akademi';
    const message = cleanText(payload.message, 1000);

    if (name.length < 2 || contact.length < 5 || message.length < 8) {
      throw new Error(
        'Mohon lengkapi nama, kontak yang valid, serta pesan minimal 8 karakter.',
      );
    }

    const now = new Date();
    const createdLabel =
      now.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) +
      ', ' +
      now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const id = generateDocId('msg');

    await setDoc(doc(dbLite, 'messages', id), {
      createdLabel: cleanText(createdLabel, 60),
      name,
      contact,
      topic,
      message,
      createdAt: serverTimestamp(),
    });
    return { ok: true, id };
  },
};

declare global {
  interface Window {
    ghazaFirebasePublic: typeof ghazaFirebase;
  }
}

window.ghazaFirebasePublic = ghazaFirebase;
window.dispatchEvent(new CustomEvent('ghaza:firebase-ready'));
