// Dramatis personae de la carrera IA.
// Cada personaje se trata como un actor shakespeariano, no como un logo.
//
// `keywords` se usa para localizar, por coincidencia de texto, las cartas
// del deck que lo mencionan (case-insensitive sobre título, idea, por qué
// importa, pregunta y prompt). No requiere mantenimiento manual de listas
// de IDs: las cartas nuevas se asocian solas si nombran al personaje.

export const PERSONAJES = [
  {
    id: "altman",
    name: "Sam Altman",
    role: "OpenAI",
    line: "El jugador de póker. Vende inevitabilidad y reparte sus cartas según quién esté sentado a la mesa.",
    keywords: ["Altman", "OpenAI", "GPT-5.6"],
  },
  {
    id: "amodei",
    name: "Dario Amodei",
    role: "Anthropic",
    line: "El físico teórico que quiere resolver la ecuación antes de encender el reactor.",
    keywords: ["Amodei", "Dario", "Anthropic", "Constitutional AI", "Fable", "Mythos"],
  },
  {
    id: "hassabis",
    name: "Demis Hassabis",
    role: "Google DeepMind",
    line: "El ajedrecista a 20 movimientos que a veces olvida que juega dentro de un elefante.",
    keywords: ["Hassabis", "Demis", "DeepMind"],
  },
  {
    id: "lecun",
    name: "Yann LeCun",
    role: "Meta",
    line: "El contrarian que a veces tiene razón por el motivo equivocado.",
    keywords: ["LeCun", "Yann"],
  },
  {
    id: "yudkowsky",
    name: "Eliezer Yudkowsky",
    role: "MIRI · doom",
    line: "El pesimista con la coherencia interna más feroz. Y quizá el más contraproducente para su propia causa.",
    keywords: ["Yudkowsky", "Eliezer"],
  },
  {
    id: "musk",
    name: "Elon Musk",
    role: "xAI · Tesla",
    line: "Convirtió capital y velocidad de construcción en compute. El resto está por verse.",
    keywords: ["Musk", "xAI", "Grok", "Tesla", "Optimus", "FSD", "Colossus"],
  },
  {
    id: "aschenbrenner",
    name: "Leopold Aschenbrenner",
    role: "Situational Awareness",
    line: "Escribió la profecía más citada de la década. Fuera de OpenAI, no dentro.",
    keywords: ["Aschenbrenner", "Leopold", "Situational Awareness"],
  },
  {
    id: "liang",
    name: "Liang Wenfeng",
    role: "DeepSeek",
    line: "Demostró que el bloqueo no bloquea: eficiencia como respuesta a la sanción.",
    keywords: ["DeepSeek", "Liang", "Wenfeng"],
  },
  {
    id: "yang",
    name: "Yang Zhilin",
    role: "Moonshot · Kimi",
    line: "El tercer shockwave tiene autor. Abrió los pesos del cuarto mejor modelo del mundo y llamó a eso estrategia.",
    keywords: ["Moonshot", "Kimi", "Yang Zhilin", "Swarm"],
  },
];

// Devuelve las cartas que mencionan a un personaje, ordenadas por id.
export function cardsForPersonaje(personaje, cards) {
  const needles = personaje.keywords.map((k) => k.toLowerCase());
  return cards.filter((card) => {
    const haystack = `${card.title} ${card.coreIdea} ${card.whyItMatters} ${card.question} ${card.prompt}`.toLowerCase();
    return needles.some((n) => haystack.includes(n));
  });
}
