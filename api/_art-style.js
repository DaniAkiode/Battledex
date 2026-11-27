// Battleground – the ONE shared art style for every image the app creates.
// Every portrait prompt is built with buildPortraitPrompt(), so the Battle Dex looks
// like a matching set. Don't write a style into a prompt anywhere else: change it here.

export const ART_STYLE =
  "Bold flat-color illustration, thick black outlines, dynamic action pose, dramatic lighting, " +
  "video game character art style. Keep it centered, filling most of the frame, isolated on a " +
  "plain solid light grey background with no scenery. Absolutely no text, words, letters, " +
  "numbers, logos, watermarks, UI elements, borders, or frames of any kind. " +
  "Illustration only, nothing else on the canvas.";

// Keeps non-human fighters non-human. Without it, words like "character", "fighter" and
// "action pose" push the image model to draw a person (e.g. "Dragon" became a human).
const STAY_TRUE_TO_SUBJECT =
  "Keep it true to its real form: if it is an animal, creature, monster, object or food, do NOT " +
  "turn it into a human, a person in a costume or a human-animal hybrid, and give it no human " +
  "body, face or clothing unless the name asks for that. Keep every detail in the name. " +
  "Real people and human characters are drawn as themselves. Its action pose should suit what " +
  "it is, not a human pose.";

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
