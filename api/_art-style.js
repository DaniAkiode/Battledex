// Battleground – the ONE shared art style for every image the app creates.
// Every portrait prompt is built with buildPortraitPrompt(), so the Battle Dex looks
// like a matching set. Don't write a style into a prompt anywhere else: change it here.

export const ART_STYLE =
  "Bold flat-color illustration, thick black outlines, dynamic action pose, dramatic lighting, " +
  "video game character art style. Keep it centered, filling most of the frame, isolated on a " +
  "plain solid light grey background with no scenery. Absolutely no text, words, letters, " +
  "numbers, logos, watermarks, UI elements, borders, or frames of any kind. " +
  "Illustration only, nothing else on the canvas.";

// Fighter name + template. Quotes are swapped out so a name can't close the quoted part early.
export function buildPortraitPrompt(fighterName) {
  const name = fighterName.replace(/"/g, "'");
  return `Character portrait of the fighter "${name}". ${ART_STYLE}`;
}
