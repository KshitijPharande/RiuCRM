export type KshitijNoteCategory = "daily" | "tired";

export const DEFAULT_DAILY_NOTES: readonly string[] = [
  "No matter how busy today got, I hope you remember how proud I am of you, Riu. My love for you is like the universe — constantly expanding, never ending, and somehow I fall in love with you all over again every single day.",
  "I built this little corner of the internet for one simple reason: so my girl can carry less stress on her shoulders and have a little more free time to smile, breathe, and be mine.",
  "Even when you're buried in edits, captions, and client messages, remember you never have to do life alone. Whenever you look up from your screen, I'm right there cheering for you.",
  "You are effortlessly brilliant at what you do, Ria. Finish what matters, leave the rest for tomorrow, and save some of that sweet energy for me tonight.",
  "Your smile is still my favorite thing in the entire world — and getting to be the reason behind even a tiny bit of your peace makes me the happiest guy alive.",
];

export const TIRED_NOTES: readonly string[] = [
  "Hey, Riu — pause right here for 30 seconds. Drop your shoulders, unclench your jaw, take one slow deep breath, and drink a sip of water. Nothing on your to-do list is more important than your peace.",
  "If today felt heavy, let tomorrow carry the rest. You don't have to be unstoppable every hour — you're allowed to rest, close the laptop, and let me take care of you.",
  "Open when you're exhausted: Remember why Xitibot carries Xitij's name — and that 'Kshitij' means where earth meets sky. Even on your longest days, I'm right there beside you, holding you close.",
  "You've already done more than enough today, my love. Close the tabs, stretch your hands, put on something cozy, and come text me so I can spoil you with attention.",
];

export function buildNotePool(
  category: KshitijNoteCategory,
  customLoveNotes?: string | null
): string[] {
  if (category === "tired") {
    return [...TIRED_NOTES];
  }

  const customLines = (customLoveNotes ?? "")
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 6);

  return [...customLines, ...DEFAULT_DAILY_NOTES];
}
