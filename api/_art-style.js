// Battleground – the ONE shared art style for every image the app creates.
// Every portrait prompt is built with buildPortraitPrompt(), so the Battle Dex looks
// like a matching set. Don't write a style into a prompt anywhere else: change it here.

// Futuristic cyberpunk / sci-fi look. The fighter is always the focus; the city is only a
// soft background, so the portraits still read clearly as a matching set in the Dex.
export const ART_STYLE =
  "Sleek, high-tech futuristic style blending cyberpunk and sci-fi. Ultra-detailed, " +
  "photorealistic 3D render, premium digital concept art, cinematic composition, 8K quality. " +
  "Colour palette of electric blue, neon purple, deep black and subtle chrome accents. " +
  "Cinematic lighting with glowing neon rim light, reflective surfaces, intricate details and " +
  "a dramatic low-angle perspective. Show the subject in a dynamic action pose, centered and " +
  "filling most of the frame. Behind it, a dark atmospheric futuristic cityscape with towering " +
  "megastructures, glowing neon lights, holographic glows and futuristic transport, softly " +
  "blurred in atmospheric fog so the subject stands out clearly. Absolutely no text, words, " +
  "letters, numbers, logos, watermarks, UI elements, borders, or frames of any kind. " +
  "The image only, nothing else on the canvas.";

// Keeps non-human fighters non-human. Without it, words like "character", "fighter" and
// "action pose" push the image model to draw a person (e.g. "Dragon" became a human).
const STAY_TRUE_TO_SUBJECT =
  "The main noun in the name is the fighter; anything after words like \"with\" or \"holding\" " +
  "is something the fighter holds, wears or has, never a replacement for it. " +
  "Keep the fighter true to its real form: if it is an animal, creature, monster, object or " +
  "food, do NOT turn it into a human, a person in a costume or a human-animal hybrid, and give " +
  "it no human body, face or clothing unless the name asks for that. Keep every detail in the " +
  "name. Real people and human characters are drawn as themselves, as recognisable humans with " +
  "a clearly visible human face. Its action pose should suit what it is, not a human pose.";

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
