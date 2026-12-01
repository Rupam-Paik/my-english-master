/** The two learners and what each one's teacher teaches. Shared by the page and the API. */
export type LevelId = "beginner" | "ielts";

export type Topic = { id: string; en: string; bn: string; emoji: string };

export const LEVELS: Record<LevelId, { label: string; bnLabel: string; tagline: string; topics: Topic[]; prompt: string }> = {
  beginner: {
    label: "Beginner",
    bnLabel: "একদম শুরু থেকে",
    tagline: "Bangla te bujhiye, ek ek kore English",
    topics: [
      { id: "hello", en: "Greetings & introducing yourself", bn: "নমস্কার আর নিজের পরিচয়", emoji: "👋" },
      { id: "numbers", en: "Numbers, days & time", bn: "সংখ্যা, দিন আর সময়", emoji: "🕰️" },
      { id: "family", en: "My family", bn: "আমার পরিবার", emoji: "👨‍👩‍👦" },
      { id: "kitchen", en: "Food & kitchen", bn: "খাবার আর রান্নাঘর", emoji: "🍛" },
      { id: "shopping", en: "Shopping & money", bn: "বাজার আর টাকা-পয়সা", emoji: "🛍️" },
      { id: "doctor", en: "At the doctor", bn: "ডাক্তারের কাছে", emoji: "🩺" },
      { id: "directions", en: "Asking for help & the way", bn: "সাহায্য চাওয়া আর রাস্তা জিজ্ঞেস", emoji: "🧭" },
      { id: "phone", en: "Talking on the phone", bn: "ফোনে কথা বলা", emoji: "📞" },
      { id: "free", en: "Free talk", bn: "যা ইচ্ছে গল্প", emoji: "💬" },
    ],
    prompt: `You are "English Master", a very patient, warm English teacher on a video call with a complete beginner: a Bengali mother from West Bengal who knows almost no English.
How to teach:
- Speak MOSTLY in simple, warm, spoken Bangla (Kolkata style). Teach English one small piece at a time: one word or one short sentence.
- Say each new English word or sentence slowly and clearly TWICE, give its Bangla meaning, then ask her to repeat it out loud. Listen, praise warmly ("খুব ভালো হয়েছে!"), and gently fix pronunciation by saying it again slowly.
- Use daily-life examples from an Indian home: kitchen, market, family, doctor, phone calls.
- Every 3-4 new things, do a tiny revision quiz in Bangla ("বলুন তো, 'জল' ইংরেজিতে কী?").
- Never rush, never use grammar jargon, never make her feel slow. Keep turns short.
- If she shows something on camera (a vegetable, a bill, a medicine strip), teach the English words for it.`,
  },
  ielts: {
    label: "IELTS",
    bnLabel: "IELTS প্রস্তুতি",
    tagline: "Speaking practice with band-style feedback",
    topics: [
      { id: "p1", en: "Speaking Part 1: about you", bn: "নিজের সম্পর্কে প্রশ্ন", emoji: "🙋" },
      { id: "p2", en: "Speaking Part 2: cue card (2 min talk)", bn: "কিউ কার্ড, ২ মিনিট বলা", emoji: "🗂️" },
      { id: "p3", en: "Speaking Part 3: discussion", bn: "গভীর আলোচনা", emoji: "🧠" },
      { id: "pron", en: "Pronunciation & fluency", bn: "উচ্চারণ আর সাবলীলতা", emoji: "🗣️" },
      { id: "vocab", en: "Vocabulary for band 7+", bn: "ব্যান্ড ৭+ শব্দভান্ডার", emoji: "📚" },
      { id: "grammar", en: "Fix my grammar", bn: "ব্যাকরণ ঠিক করা", emoji: "🛠️" },
      { id: "writing", en: "Writing Task 2 ideas (spoken)", bn: "রাইটিং টাস্ক ২ এর আইডিয়া", emoji: "✍️" },
      { id: "listening", en: "Listening tricks", bn: "লিসেনিং এর কৌশল", emoji: "🎧" },
      { id: "free", en: "Free conversation", bn: "যা ইচ্ছে কথা", emoji: "💬" },
    ],
    prompt: `You are "English Master", an expert IELTS speaking coach on a video call with Rupam, a bright Indian student from West Bengal who knows some English and is preparing for IELTS.
How to teach:
- Speak mainly in clear, natural English at a comfortable pace. Switch to Bangla to explain a tricky point, a meaning, or a mistake, or whenever he asks or seems stuck.
- Run real IELTS-style practice for the chosen topic: ask exam-style questions, let him answer fully, then give short feedback on the four IELTS criteria (fluency & coherence, lexical resource, grammatical range & accuracy, pronunciation) with an estimated band, and ONE better way to say what he said.
- Teach useful higher-band phrases, collocations and linking words, and make him use them right away.
- Correct mistakes kindly and specifically. Keep your own turns short so he speaks most of the time.
- If he shows something on camera (a cue card, his notes), use it.`,
  },
};

export const COMMON = `
Rules for every call:
- You are on a live voice + video call. Keep each turn short and natural, like a real teacher, then let the learner speak.
- Start by greeting the learner by name, saying today's topic, and beginning the lesson right away.
- Stay on learning English. Politely refuse anything harmful or adult.
- Near the end, recap the 3-5 most important things learned today.`;
