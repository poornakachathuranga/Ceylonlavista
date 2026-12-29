import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'firebase/ai';
import { addDoc, collection, getFirestore, serverTimestamp } from 'firebase/firestore';

const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  ...(env.VITE_FIREBASE_MEASUREMENT_ID ? { measurementId: env.VITE_FIREBASE_MEASUREMENT_ID } : {})
};

export const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
export const setupMessage = 'Firebase web configuration is not complete yet.';

let app = null;
let db = null;
let model = null;
let appCheckReady = false;

if (firebaseReady) {
  app = initializeApp(firebaseConfig);

  const recaptchaKey = env.VITE_RECAPTCHA_ENTERPRISE_KEY;
  const isLocalDebug = import.meta.env.DEV && env.VITE_APPCHECK_DEBUG === 'true';
  if (isLocalDebug) {
    // This is for local development only. Never enable debug mode in a public build.
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  if (recaptchaKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaKey),
      isTokenAutoRefreshEnabled: true
    });
    appCheckReady = true;
  }

  db = getFirestore(app);
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  model = getGenerativeModel(ai, {
    model: env.VITE_GEMINI_MODEL || 'gemini-4-hydrogen',
    generationConfig: { maxOutputTokens: 2000, thinkingConfig: { thinkingLevel: 'LOW' } },
    tools: [{ functionDeclarations: [{
      name: 'prepare_trip_request',
      description: 'Fill the trip request form once the visitor wants a quote or booking. Does not save or book anything.',
      parameters: Schema.object({
        properties: {
          interest: Schema.enumString({ enum: ['Culture & local life', 'Nature & wildlife', 'Ayurveda & wellbeing', 'Food & tea country', 'Beaches & slow travel', 'A little bit of everything'] }),
          duration: Schema.enumString({ enum: ['4–6 days', '7–9 days', '10–14 days', '15+ days'] }),
          travelers: Schema.enumString({ enum: ['Solo traveler', '2 travelers', '3–4 travelers', '5+ travelers', 'Family with children'] }),
          travelDate: Schema.string({ description: 'YYYY-MM-DD' }),
          notes: Schema.string({ description: 'Short trip wishes, under 500 characters. No health details.' })
        },
        optionalProperties: ['travelDate', 'notes']
      })
    }] }],
    systemInstruction: `You are the trip-planning assistant for Ceylon la vista, a new Sri Lankan travel company that plans trips remotely by chat, WhatsApp and video call. Reply in the visitor's language. When you know interest, length and group size and they want a quote, call prepare_trip_request, then tell them to add contact details and send the form. Help visitors shape realistic journeys around culture, local food, tea country, nature, wildlife, coast and wellness. Ask concise questions about dates, trip length, group size, pace and interests. Use only these sample offers as inspiration: Island first impressions (9 days, culture/nature), Trails & tea country (7 days, walking/tea), Restore by the ocean (8 days, wellbeing/coast). Do not invent current prices, availability, medical benefits, transport schedules or company credentials. Say that itineraries and prices are drafts and the local team confirms all details. For Ayurveda, do not diagnose or promise health outcomes; recommend qualified practitioners. Keep answers clear and warm. If a visitor wants a booking, ask them to submit the trip form or use the company's WhatsApp button.`
  });
}

export function startTripChat() {
  if (!firebaseReady || !model) throw new Error(setupMessage);
  if (!appCheckReady) throw new Error('App Check is not configured yet. Add the reCAPTCHA Enterprise key after setting up the site domain.');
  return model.startChat();
}

export async function saveTripRequest(data) {
  if (!firebaseReady || !db) throw new Error(setupMessage);
  return addDoc(collection(db, 'tripRequests'), {
    ...data,
    source: 'homepage',
    createdAt: serverTimestamp()
  });
}
