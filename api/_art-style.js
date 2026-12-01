// Battleground – the ONE shared art style for every image the app creates.
// Every portrait prompt is built with buildPortraitPrompt(), so the Battle Dex looks
// like a matching set. Don't write a style into a prompt anywhere else: change it here.

// Futuristic cyberpunk / sci-fi look. The style lives in the LIGHTING and the BACKGROUND
// only: the fighter keeps its own true colours and look, so "Goku" still has his orange gi
// and a yellow rubber duck stays yellow. The neon city keeps the Dex a matching set.
export const ART_STYLE =
  "Ultra-detailed premium digital concept art, cinematic composition. " +
  "The fighter keeps its own true colours, materials, outfit and features: do not recolour, " +
  "redesign or add armour, cyber parts or a costume it doesn't have. " +
  "The futuristic cyberpunk feel comes from the lighting and the background only: glowing " +
  "electric blue and neon purple rim light on the edges of the fighter, and behind it a dark " +
  "futuristic cityscape with towering megastructures and neon lights, softly blurred in " +
  "atmospheric fog so the fighter stands out clearly. Show the fighter in a dynamic action " +
  "pose with a slightly low camera angle, centered, filling most of the square frame, with " +
  "the whole head and face fully inside the frame. Absolutely no text, words, letters, " +
  "numbers, logos, watermarks, UI elements, borders, or frames of any kind. " +
  "The image only, nothing else on the canvas.";

// Keeps non-human fighters non-human. Without it, words like "character", "fighter" and
// "action pose" push the image model to draw a person (e.g. "Dragon" became a human).
const STAY_TRUE_TO_SUBJECT =
  "The main noun in the name is the fighter; anything after words like \"with\" or \"holding\" " +
  "is something the fighter holds, wears or has, never a replacement for it. " +
  "Keep the fighter true to its real form: if it is an animal, creature, monster, object or " +
  "food, do NOT turn it into a human, a person in a costume or a human-animal hybrid, and give " +
  "it no human body, face or clothing unless the name asks for that. Keep every detail in the " +
  "name: colours, sizes, numbers, materials, clothing and anything held. Real people and human " +
  "characters are drawn as themselves, as recognisable humans with a clearly visible human face. " +
  "If the name is a well-known character, creature or figure from films, games, cartoons, comics, " +
  "myths or history, draw it so a fan would recognise it instantly: its signature face, hair, " +
  "body shape, colours, outfit and trademark items, in its usual look. " +
  "Its action pose should suit what it is, not a human pose.";

// Subject first, then the stay-true rule, then the shared art style.
// Quotes are swapped out so a name can't close the quoted part early.
export function buildPortraitPrompt(fighterName) {
  const name = fighterName.replace(/"/g, "'");
  return (
    `The subject is: "${name}". Draw exactly this subject as it is literally described. ` +
    `${STAY_TRUE_TO_SUBJECT} ` +
    `Art style: ${ART_STYLE}`
  );
}
