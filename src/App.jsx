import { useMemo, useState } from "react";
import { CARDS } from "./data/cards";
import { getIntelForDate } from "./data/intelligence";
import { PERSONAJES, cardsForPersonaje } from "./data/personajes";

const MODE_CATEGORIES = {
  "Todo": null,
  "Abismo Cósmico": ["Tiempo cósmico", "Futuro profundo", "Fermi y cosmología"],
  "Guerra IA": ["Labs en guerra", "Señal IA del día", "AGI y Bostrom", "Duelos incómodos"],
  "Espejo Personal": ["Humano post-trabajo", "Moloch y teoría de juegos", "Preguntas para no dormir"],
  "Preguntas para no dormir": ["Preguntas para no dormir"],
};

const MODE_LIST = Object.keys(MODE_CATEGORIES);

// Cartas activas = todas menos las archivadas (retired). Archivar, no borrar.
const ACTIVE_CARDS = CARDS.filter((card) => !card.retired);

const categories = ["Todas", ...Array.from(new Set(ACTIVE_CARDS.map((card) => card.category)))];

// Frescura: la "última edición" es la fecha addedOn más reciente del mazo.
// Las cartas de esa edición se marcan como NEW (independiente del reloj real).
const DATED_CARDS = ACTIVE_CARDS.filter((card) => card.addedOn);
const LATEST_EDITION = DATED_CARDS.length
  ? DATED_CARDS.reduce((max, card) => (card.addedOn > max ? card.addedOn : max), DATED_CARDS[0].addedOn)
  : null;
const RECENT_CARDS = LATEST_EDITION ? ACTIVE_CARDS.filter((card) => card.addedOn === LATEST_EDITION) : [];

function isNewCard(card) {
  return !!LATEST_EDITION && card.addedOn === LATEST_EDITION;
}

function editionMonth(addedOn) {
  if (!addedOn) return "";
  const [y, m] = addedOn.split("-");
  return `${m}.${y}`;
}

function editionFull(addedOn) {
  if (!addedOn) return "";
  const [y, m, d] = addedOn.split("-");
  return `${d}.${m}.${y}`;
}

const TREND_SYMBOL = {
  "up-strong": "▲▲",
  "up": "▲",
  "flat": "→",
  "down": "▼",
  "down-strong": "▼▼",
};

function getStoredFavorites() {
  try {
    return JSON.parse(localStorage.getItem("moloch-favorites")) || [];
  } catch {
    return [];
  }
}

function getStoredNotes() {
  try {
    return JSON.parse(localStorage.getItem("moloch-notes")) || {};
  } catch {
    return {};
  }
}

function getStoredSeen() {
  try {
    return JSON.parse(localStorage.getItem("moloch-seen")) || [];
  } catch {
    return [];
  }
}

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Racha de visitas: se actualiza una vez por día natural. Si faltas un día, cae a 1.
function updateStreak() {
  try {
    const stored = JSON.parse(localStorage.getItem("moloch-streak")) || { last: null, count: 0, best: 0 };
    const today = dateKey(new Date());
    if (stored.last === today) return stored;
    const yesterday = dateKey(new Date(Date.now() - 86400000));
    const count = stored.last === yesterday ? stored.count + 1 : 1;
    const best = Math.max(count, stored.best || 0);
    const updated = { last: today, count, best };
    localStorage.setItem("moloch-streak", JSON.stringify(updated));
    return updated;
  } catch {
    return { last: null, count: 1, best: 1 };
  }
}

function logActivity(entry) {
  try {
    const raw = JSON.parse(localStorage.getItem("moloch-activity") || "[]");
    raw.push({ t: Date.now(), ...entry });
    localStorage.setItem("moloch-activity", JSON.stringify(raw.slice(-500)));
  } catch {
    // localStorage no disponible: el espejo se queda vacío, sin romper nada.
  }
}

function getActivity() {
  try {
    return JSON.parse(localStorage.getItem("moloch-activity") || "[]");
  } catch {
    return [];
  }
}

function computeAudit(events) {
  const cutoff = Date.now() - 30 * 86400000;
  const recent = events.filter((e) => e.t >= cutoff);
  const draws = recent.filter((e) => e.type === "draw");
  const copies = recent.filter((e) => e.type === "copy");

  const catCounts = {};
  for (const d of draws) if (d.category) catCounts[d.category] = (catCounts[d.category] || 0) + 1;
  const topCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 3);

  const allCats = Array.from(new Set(CARDS.map((c) => c.category)));
  const avoided = allCats.filter((c) => !catCounts[c]);

  const modeCounts = {};
  for (const d of draws) if (d.mode) modeCounts[d.mode] = (modeCounts[d.mode] || 0) + 1;
  const topMode = Object.entries(modeCounts).sort((a, b) => b[1] - a[1])[0];

  const expanded = copies.filter((c) => c.copyType === "expanded").length;
  const expandedPct = copies.length ? Math.round((expanded / copies.length) * 100) : 0;

  return {
    drawCount: draws.length,
    copyCount: copies.length,
    topCats,
    avoided,
    topMode: topMode ? topMode[0] : null,
    expandedPct,
  };
}

// Logros: se calculan sobre actividad completa + estado persistido. Tono terminal, no parque infantil.
const ACHIEVEMENTS = [
  { id: "first-draw", label: "Primera activación", hint: "Roba tu primera carta", test: (s) => s.draws >= 1 },
  { id: "ten-draws", label: "10 activaciones", hint: "Roba 10 cartas", test: (s) => s.draws >= 10 },
  { id: "explorer-25", label: "25 exploradas", hint: "Ve 25 cartas distintas", test: (s) => s.seenCount >= 25 },
  { id: "half-deck", label: "Medio mazo", hint: "Ve la mitad del mazo", test: (s) => s.total > 0 && s.seenCount >= Math.ceil(s.total / 2) },
  { id: "full-deck", label: "Mazo completo", hint: "Ve todas las cartas activas", test: (s) => s.total > 0 && s.seenCount >= s.total },
  { id: "first-cross", label: "Primer cruce", hint: "Cruza dos cartas", test: (s) => s.crosses >= 1 },
  { id: "adversary", label: "Abogado del diablo", hint: "Copia un prompt en modo adversario", test: (s) => s.advCopies >= 1 },
  { id: "scribe", label: "Escriba", hint: "Guarda una nota privada", test: (s) => s.noteCount >= 1 },
  { id: "streak-3", label: "Racha ×3", hint: "Vuelve 3 días seguidos", test: (s) => s.bestStreak >= 3 },
  { id: "streak-7", label: "Racha ×7", hint: "Vuelve 7 días seguidos", test: (s) => s.bestStreak >= 7 },
];

function computeAchievementStats({ events, seenCount, total, noteCount, bestStreak }) {
  const draws = events.filter((e) => e.type === "draw").length;
  const crosses = events.filter(
    (e) => (e.type === "draw" && e.mode === "Cruce") || (e.type === "copy" && e.copyType === "cross")
  ).length;
  const advCopies = events.filter((e) => e.type === "copy" && e.adv).length;
  return { draws, crosses, advCopies, seenCount, total, noteCount, bestStreak };
}

function formatStamp(ms) {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

// Copia con fallback: navigator.clipboard exige contexto seguro (https) y puede
// fallar; el textarea + execCommand funciona también en http plano.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

const ADVERSARIAL_PREFIX = `Argumenta la tesis opuesta a la que esta carta sugiere. Sin straw man. Construye el mejor caso posible para la posición incómoda. Si no lo consigues, di por qué.\n\n---\n\n`;

function wrapAdversarial(prompt, isActive) {
  return isActive ? ADVERSARIAL_PREFIX + prompt : prompt;
}

function getDailyCard() {
  const today = new Date();
  const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  return ACTIVE_CARDS[seed % ACTIVE_CARDS.length];
}

function formatDailyDate() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

function buildCrossPrompt(a, b) {
  return (
    `Tienes dos cartas ante ti.\n\n` +
    `--- Carta A · ${a.category} ---\n` +
    `Título: ${a.title}\n` +
    `Idea: ${a.coreIdea}\n` +
    `Pregunta: ${a.question}\n\n` +
    `--- Carta B · ${b.category} ---\n` +
    `Título: ${b.title}\n` +
    `Idea: ${b.coreIdea}\n` +
    `Pregunta: ${b.question}\n\n` +
    `--- Tarea ---\n` +
    `Aplica la lógica de la Carta A al problema planteado por la Carta B. ` +
    `Identifica qué se ilumina, qué se rompe en el cruce, y qué tercera pregunta emerge ` +
    `que no aparecería en ninguna de las dos por separado. Sé específico y técnico, no abstracto. ` +
    `No resuelvas el dilema prematuramente: déjalo vivo.`
  );
}

function pickCrossPair() {
  const a = ACTIVE_CARDS[Math.floor(Math.random() * ACTIVE_CARDS.length)];
  const otherCategory = ACTIVE_CARDS.filter((c) => c.category !== a.category);
  const b = otherCategory[Math.floor(Math.random() * otherCategory.length)];
  return { a, b };
}

function IntelCard({ card, variant = "primary" }) {
  return (
    <article className={`intel-card intel-card--${variant}`}>
      <header className="intel-head">
        <div className="intel-title-block">
          <h3 className="intel-title">{card.title}</h3>
          <span className="intel-subtitle">{card.subtitle}</span>
        </div>
        <div className="intel-head-right">
          <span className={`intel-level intel-level--${card.level.toLowerCase()}`}>
            {card.level}
          </span>
          {card.date && <span className="intel-date">{card.date}</span>}
        </div>
      </header>

      <p className="intel-headline">{card.headline}</p>

      <ul className="intel-rows">
        {card.rows.map((row) => (
          <li key={row.name} className="intel-row">
            <span className={`intel-trend intel-trend--${row.trend}`}>
              {TREND_SYMBOL[row.trend] || "·"}
            </span>
            <span className="intel-row-name">{row.name}</span>
            <span className="intel-row-note">{row.note}</span>
          </li>
        ))}
      </ul>

      <footer className="intel-foot">
        <div className="intel-foot-row">
          <span className="intel-foot-label">Signal</span>
          <span>{card.signal}</span>
        </div>
        <div className="intel-foot-row">
          <span className="intel-foot-label">Risk / Opp</span>
          <span>{card.risk}</span>
        </div>
      </footer>
    </article>
  );
}

export default function App() {
  const [activeMode, setActiveMode] = useState("Todo");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [currentCard, setCurrentCard] = useState(CARDS[0]);
  const [favorites, setFavorites] = useState(getStoredFavorites());
  const [showFavorites, setShowFavorites] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedExpanded, setCopiedExpanded] = useState(false);
  const [copiedCross, setCopiedCross] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [adversarialMode, setAdversarialMode] = useState(false);
  const [crossedCards, setCrossedCards] = useState(null);
  const [notes, setNotes] = useState(getStoredNotes());
  const [activityVersion, setActivityVersion] = useState(0);
  const [personajesOpen, setPersonajesOpen] = useState(false);
  const [selectedPersonaje, setSelectedPersonaje] = useState(PERSONAJES[0].id);
  const [copiedShare, setCopiedShare] = useState(false);
  const [seen, setSeen] = useState(getStoredSeen());
  const [streak] = useState(() => updateStreak());

  const intel = useMemo(() => getIntelForDate(new Date()), []);
  const dailyCard = useMemo(() => getDailyCard(), []);
  const dailyDate = useMemo(() => formatDailyDate(), []);
  const audit = useMemo(() => computeAudit(getActivity()), [activityVersion]);

  const seenActiveCount = useMemo(
    () => ACTIVE_CARDS.filter((card) => seen.includes(card.id)).length,
    [seen]
  );

  const achievementStats = useMemo(
    () =>
      computeAchievementStats({
        events: getActivity(),
        seenCount: seenActiveCount,
        total: ACTIVE_CARDS.length,
        noteCount: Object.keys(notes).length,
        bestStreak: streak.best || streak.count,
      }),
    [activityVersion, seenActiveCount, notes, streak]
  );

  const unlockedCount = ACHIEVEMENTS.filter((a) => a.test(achievementStats)).length;

  function markSeen(cardId) {
    setSeen((prev) => {
      if (prev.includes(cardId)) return prev;
      const updated = [...prev, cardId];
      try {
        localStorage.setItem("moloch-seen", JSON.stringify(updated));
      } catch {
        // sin persistencia: el progreso vive solo en la sesión
      }
      return updated;
    });
  }

  const activePersonaje = PERSONAJES.find((p) => p.id === selectedPersonaje) || PERSONAJES[0];
  const personajeCards = useMemo(
    () => cardsForPersonaje(activePersonaje, ACTIVE_CARDS),
    [activePersonaje]
  );

  function track(entry) {
    logActivity(entry);
    setActivityVersion((v) => v + 1);
  }

  function saveNote(cardId, text) {
    const updated = { ...notes };
    if (text.trim()) {
      updated[cardId] = { text, updated: Date.now() };
    } else {
      delete updated[cardId];
    }
    setNotes(updated);
    localStorage.setItem("moloch-notes", JSON.stringify(updated));
  }

  function openCardInDeck(card) {
    setCurrentCard(card);
    setDeckOpen(true);
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
    markSeen(card.id);
    track({ type: "draw", category: card.category, mode: "Personajes" });
    setTimeout(() => {
      document.querySelector(".deck-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  const PROMPT_SUFFIX = `\n\nResponde en español de España. Quiero un análisis directo, técnico y sin suavidad corporativa. No me des una respuesta genérica ni motivacional. Si hay autoengaño, señálalo. Si mi premisa es floja, corrígela. Usa pensamiento de primeros principios, teoría de incentivos y consecuencias prácticas. Termina con una conclusión clara y accionable.`;

  const modeCards = useMemo(() => {
    const modeCats = MODE_CATEGORIES[activeMode];
    if (!modeCats) return ACTIVE_CARDS;
    return ACTIVE_CARDS.filter((card) => modeCats.includes(card.category));
  }, [activeMode]);

  const filteredCards = useMemo(() => {
    if (selectedCategory === "Todas") return modeCards;
    return modeCards.filter((card) => card.category === selectedCategory);
  }, [modeCards, selectedCategory]);

  const favoriteCards = ACTIVE_CARDS.filter((card) => favorites.includes(card.id));
  const isFavorite = favorites.includes(currentCard.id);

  function resetCopyState() {
    setCopied(false);
    setCopiedExpanded(false);
    setCopiedCross(false);
    setCopiedShare(false);
  }

  function selectMode(mode) {
    setActiveMode(mode);
    setSelectedCategory("Todas");
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
  }

  function drawSimilarCard() {
    const pool = ACTIVE_CARDS.filter((card) => card.category === currentCard.category);
    const candidates = pool.length > 1 ? pool.filter((card) => card.id !== currentCard.id) : pool;
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    setCurrentCard(next);
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
    markSeen(next.id);
    track({ type: "draw", category: next.category, mode: activeMode });
  }

  function drawRecent() {
    if (RECENT_CARDS.length === 0) return;
    const next = RECENT_CARDS[Math.floor(Math.random() * RECENT_CARDS.length)];
    setCurrentCard(next);
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
    markSeen(next.id);
    track({ type: "draw", category: next.category, mode: "Recientes" });
  }

  function drawCard() {
    const pool = filteredCards.length ? filteredCards : modeCards;
    // Prioridad de novedad: si quedan cartas no vistas en el pool, se roba de ahí
    // casi siempre (75%). El 25% restante mantiene viva la relectura.
    const unseen = pool.filter((card) => !seen.includes(card.id) && card.id !== currentCard.id);
    const source = unseen.length > 0 && Math.random() < 0.75 ? unseen : pool;

    const currentIndex = source.findIndex((card) => card.id === currentCard.id);
    let nextIndex = Math.floor(Math.random() * source.length);

    if (source.length > 1 && nextIndex === currentIndex) {
      nextIndex = (nextIndex + 1) % source.length;
    }

    const next = source[nextIndex];
    setCurrentCard(next);
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
    markSeen(next.id);
    track({ type: "draw", category: next.category, mode: activeMode });
  }

  function crossTwoCards() {
    const pair = pickCrossPair();
    setCrossedCards(pair);
    setShowFavorites(false);
    resetCopyState();
    markSeen(pair.a.id);
    markSeen(pair.b.id);
    track({ type: "draw", category: pair.a.category, mode: "Cruce" });
  }

  function activateDailyCard() {
    setCurrentCard(dailyCard);
    setDeckOpen(true);
    setShowFavorites(false);
    setCrossedCards(null);
    resetCopyState();
    markSeen(dailyCard.id);
    track({ type: "draw", category: dailyCard.category, mode: "Carta del día" });
    setTimeout(() => {
      document.querySelector(".deck-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function toggleFavorite() {
    const updated = isFavorite
      ? favorites.filter((id) => id !== currentCard.id)
      : [...favorites, currentCard.id];

    setFavorites(updated);
    localStorage.setItem("moloch-favorites", JSON.stringify(updated));
  }

  async function copyPrompt() {
    if (!(await copyText(wrapAdversarial(currentCard.prompt, adversarialMode)))) return;
    setCopied(true);
    track({ type: "copy", copyType: "normal", adv: adversarialMode });
    setTimeout(() => setCopied(false), 1400);
  }

  async function copyExpandedPrompt() {
    const base = wrapAdversarial(currentCard.prompt, adversarialMode);
    if (!(await copyText(base + PROMPT_SUFFIX))) return;
    setCopiedExpanded(true);
    track({ type: "copy", copyType: "expanded", adv: adversarialMode });
    setTimeout(() => setCopiedExpanded(false), 1400);
  }

  async function copyCrossPrompt() {
    if (!crossedCards) return;
    const base = buildCrossPrompt(crossedCards.a, crossedCards.b);
    if (!(await copyText(wrapAdversarial(base, adversarialMode)))) return;
    setCopiedCross(true);
    track({ type: "copy", copyType: "cross", adv: adversarialMode });
    setTimeout(() => setCopiedCross(false), 1400);
  }

  async function shareCard() {
    const text =
      `MOLOCH DECK · ${currentCard.category}\n\n` +
      `«${currentCard.title}»\n\n` +
      `${currentCard.coreIdea}\n\n` +
      `Pregunta incómoda: ${currentCard.question}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Moloch Deck", text });
      } catch {
        return; // usuario canceló la hoja de compartir
      }
    } else if (!(await copyText(text))) {
      return;
    }
    setCopiedShare(true);
    track({ type: "share" });
    setTimeout(() => setCopiedShare(false), 1400);
  }

  const visibleCards = showFavorites ? favoriteCards : [currentCard];

  return (
    <main className="app">
      <style>{`
        :root {
          --bg: #07070a;
          --surface: rgba(13, 13, 20, 0.82);
          --surface-2: rgba(255, 255, 255, 0.04);
          --border: rgba(255, 255, 255, 0.08);
          --border-strong: rgba(255, 255, 255, 0.16);
          --text: #f4f1ea;
          --text-dim: #a9a19a;
          --text-mute: #6f6962;
          --accent: #a99cff;
          --accent-warm: #ff8a9b;
          --mono: ui-monospace, "SF Mono", "JetBrains Mono", "Fira Code", Menlo, monospace;
          --green: #5ee7a3;
          --amber: #f5c451;
          --orange: #ff9354;
          --red: #ff5a72;
          --gray: #8a847d;
        }

        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          background:
            radial-gradient(circle at 12% 0%, rgba(116, 89, 255, 0.18), transparent 36%),
            radial-gradient(circle at 88% 18%, rgba(255, 90, 120, 0.10), transparent 32%),
            linear-gradient(180deg, #060609 0%, #050507 100%);
          background-attachment: fixed;
          color: var(--text);
        }

        .app {
          min-height: 100vh;
          padding: 36px 22px 64px;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .shell {
          width: min(1180px, 100%);
        }

        /* ---------- Terminal header ---------- */

        .term-bar {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          align-items: center;
          justify-content: space-between;
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--text-mute);
          padding: 10px 14px;
          border: 1px solid var(--border);
          border-radius: 10px;
          background: var(--surface-2);
          margin-bottom: 22px;
        }

        .term-bar .live {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--accent);
        }

        .term-bar .live::before {
          content: "";
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--green);
          box-shadow: 0 0 8px var(--green);
          animation: pulse 1.8s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }

        .term-bar .streak {
          color: var(--text-dim);
        }

        .term-bar .streak--hot {
          color: var(--orange);
          text-shadow: 0 0 12px rgba(255, 147, 84, 0.35);
        }

        .hero {
          margin-bottom: 28px;
        }

        .eyebrow {
          color: var(--accent);
          text-transform: uppercase;
          letter-spacing: 0.22em;
          font-family: var(--mono);
          font-size: 11px;
          margin-bottom: 14px;
        }

        h1 {
          font-size: clamp(40px, 7vw, 72px);
          line-height: 0.92;
          margin: 0;
          letter-spacing: -0.05em;
          font-weight: 800;
        }

        .subtitle {
          color: var(--text-dim);
          font-size: 17px;
          max-width: 760px;
          margin: 16px 0 0;
          line-height: 1.5;
        }

        /* ---------- Moloch Signal banner ---------- */

        .signal-banner {
          margin: 24px 0 32px;
          padding: 24px 28px;
          border: 1px solid rgba(255, 90, 114, 0.32);
          border-left: 4px solid var(--red);
          border-radius: 14px;
          background:
            linear-gradient(90deg, rgba(255, 90, 114, 0.10), rgba(255, 90, 114, 0.02) 60%),
            rgba(13, 13, 20, 0.6);
        }

        .signal-banner .signal-label {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--red);
          margin-bottom: 10px;
        }

        .signal-banner blockquote {
          margin: 0;
          font-size: clamp(18px, 2.4vw, 22px);
          line-height: 1.4;
          font-weight: 500;
          color: #fbeae0;
        }

        .signal-banner .signal-context {
          margin-top: 10px;
          color: var(--text-dim);
          font-size: 13px;
          font-family: var(--mono);
        }

        /* ---------- Intelligence grid ---------- */

        .section-label {
          display: flex;
          align-items: center;
          gap: 10px;
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--text-mute);
          margin: 36px 0 14px;
        }

        .section-label::after {
          content: "";
          flex: 1;
          height: 1px;
          background: var(--border);
        }

        .intel-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .intel-grid--secondary {
          grid-template-columns: 1fr;
        }

        .intel-card {
          border: 1px solid var(--border);
          background: var(--surface);
          border-radius: 14px;
          padding: 22px 24px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          transition: border-color 0.2s ease, transform 0.2s ease;
        }

        .intel-card:hover {
          border-color: var(--border-strong);
          transform: translateY(-1px);
        }

        .intel-head {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          justify-content: space-between;
        }

        .intel-title {
          margin: 0;
          font-size: 19px;
          letter-spacing: -0.02em;
          font-weight: 700;
        }

        .intel-subtitle {
          display: block;
          margin-top: 4px;
          color: var(--text-mute);
          font-size: 12px;
          font-family: var(--mono);
          letter-spacing: 0.05em;
        }

        .intel-head-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
          flex-shrink: 0;
        }

        .intel-level {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          padding: 5px 9px;
          border-radius: 999px;
          border: 1px solid currentColor;
        }

        .intel-date {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.08em;
          color: var(--text-mute);
        }

        .intel-level--low { color: var(--green); }
        .intel-level--medium { color: var(--amber); }
        .intel-level--high { color: var(--orange); }
        .intel-level--extreme {
          color: var(--red);
          background: rgba(255, 90, 114, 0.08);
        }

        .intel-headline {
          margin: 0;
          color: #ece6dc;
          font-size: 14.5px;
          line-height: 1.5;
        }

        .intel-rows {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
          border-top: 1px solid var(--border);
          padding-top: 12px;
        }

        .intel-row {
          display: grid;
          grid-template-columns: 28px 130px 1fr;
          gap: 10px;
          align-items: baseline;
          font-size: 13px;
          line-height: 1.45;
        }

        .intel-trend {
          font-family: var(--mono);
          font-size: 11px;
          font-weight: 700;
          text-align: center;
        }

        .intel-trend--up,
        .intel-trend--up-strong { color: var(--green); }
        .intel-trend--flat { color: var(--gray); }
        .intel-trend--down,
        .intel-trend--down-strong { color: var(--red); }

        .intel-row-name {
          font-weight: 600;
          color: var(--text);
          font-size: 13px;
        }

        .intel-row-note {
          color: var(--text-dim);
        }

        .intel-foot {
          border-top: 1px dashed var(--border);
          padding-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 13px;
        }

        .intel-foot-row {
          display: grid;
          grid-template-columns: 90px 1fr;
          gap: 12px;
          align-items: baseline;
          color: var(--text-dim);
        }

        .intel-foot-label {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--accent);
        }

        /* ---------- Deck collapse ---------- */

        .deck-toggle {
          margin-top: 48px;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 16px 22px;
          border: 1px solid var(--border);
          border-radius: 14px;
          background: var(--surface-2);
          color: var(--text);
          font-family: var(--mono);
          font-size: 12px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          cursor: pointer;
          transition: border-color 0.2s ease, background 0.2s ease;
        }

        .deck-toggle:hover {
          border-color: var(--border-strong);
          background: rgba(255, 255, 255, 0.06);
        }

        .deck-toggle .chev {
          font-family: var(--mono);
          color: var(--accent);
        }

        .deck-section {
          margin-top: 22px;
        }

        /* ---------- Conversation deck (preserved) ---------- */

        .modes {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin: 0 0 16px;
        }

        .mode-btn {
          font-size: 13px;
          padding: 8px 16px;
        }

        .mode-btn.active {
          background: rgba(169, 156, 255, 0.22);
          border-color: rgba(169, 156, 255, 0.6);
          color: #d0c8ff;
        }

        .controls {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: center;
          margin: 0 0 22px;
        }

        .counter {
          color: var(--text-dim);
          margin: 0 0 18px;
          font-size: 13px;
          font-family: var(--mono);
        }

        select,
        button {
          border: 1px solid var(--border-strong);
          background: rgba(255, 255, 255, 0.06);
          color: var(--text);
          padding: 11px 14px;
          border-radius: 999px;
          font-size: 14px;
          font-family: inherit;
        }

        select { min-width: 210px; }

        button {
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease, border 0.15s ease;
        }

        button:hover {
          transform: translateY(-1px);
          background: rgba(255, 255, 255, 0.11);
          border-color: rgba(255, 255, 255, 0.28);
        }

        .primary {
          background: linear-gradient(135deg, #8d7cff, #ff6680);
          color: white;
          border: none;
          font-weight: 700;
        }

        .card {
          border: 1px solid var(--border);
          background: var(--surface);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: clamp(22px, 4vw, 36px);
          box-shadow: 0 28px 80px rgba(0, 0, 0, 0.42);
          animation: rise 0.28s ease both;
        }

        @keyframes rise {
          from { opacity: 0; transform: translateY(10px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .category {
          display: inline-flex;
          color: var(--accent);
          border: 1px solid rgba(169, 156, 255, 0.25);
          background: rgba(169, 156, 255, 0.08);
          padding: 7px 11px;
          border-radius: 999px;
          font-size: 12px;
          font-family: var(--mono);
          letter-spacing: 0.06em;
          margin-bottom: 16px;
        }

        h2 {
          font-size: clamp(26px, 4vw, 42px);
          margin: 0 0 22px;
          letter-spacing: -0.04em;
          line-height: 1.05;
        }

        .grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
        }

        .section {
          border-top: 1px solid var(--border);
          padding-top: 16px;
        }

        .section.full { grid-column: 1 / -1; }

        .label {
          color: #ffb3c0;
          font-size: 11px;
          font-family: var(--mono);
          text-transform: uppercase;
          letter-spacing: 0.18em;
          margin-bottom: 8px;
        }

        p {
          color: #e5ded3;
          line-height: 1.6;
          margin: 0;
        }

        .prompt {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 16px;
          color: #f6efe6;
          font-size: 14px;
        }

        .metrics {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 22px;
        }

        .metric {
          border: 1px solid var(--border);
          border-radius: 999px;
          padding: 8px 12px;
          color: var(--text-dim);
          background: rgba(255, 255, 255, 0.04);
          font-size: 12px;
          font-family: var(--mono);
        }

        .empty {
          color: var(--text-dim);
          padding: 26px;
          border: 1px dashed rgba(255,255,255,0.2);
          border-radius: 18px;
        }

        /* ---------- Signal ticker ---------- */

        .ticker {
          margin: -16px 0 32px;
          padding: 14px 18px;
          border: 1px solid var(--border);
          border-top: none;
          border-radius: 0 0 14px 14px;
          background: rgba(0, 0, 0, 0.32);
          font-family: var(--mono);
          font-size: 12px;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .ticker-line {
          display: grid;
          grid-template-columns: 56px 1fr;
          gap: 14px;
          color: var(--text-dim);
          line-height: 1.55;
        }

        .ticker-line:nth-child(1) { color: var(--text); }
        .ticker-line:nth-child(2) { opacity: 0.85; }
        .ticker-line:nth-child(3) { opacity: 0.7; }
        .ticker-line:nth-child(4) { opacity: 0.55; }
        .ticker-line:nth-child(5) { opacity: 0.4; }

        .ticker-time { color: var(--accent); font-weight: 600; }

        /* ---------- Daily card panel ---------- */

        .daily-card {
          margin-top: 24px;
          padding: 20px 22px;
          border: 1px solid rgba(169, 156, 255, 0.32);
          border-left: 4px solid var(--accent);
          border-radius: 14px;
          background:
            linear-gradient(90deg, rgba(169, 156, 255, 0.08), transparent 60%),
            rgba(13, 13, 20, 0.6);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
        }

        .daily-info { flex: 1; min-width: 240px; }

        .daily-eyebrow {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--accent);
          margin-bottom: 8px;
        }

        .daily-title {
          margin: 0;
          font-size: clamp(18px, 2vw, 22px);
          letter-spacing: -0.02em;
          font-weight: 700;
          line-height: 1.2;
        }

        .daily-meta {
          margin-top: 8px;
          color: var(--text-mute);
          font-size: 11px;
          font-family: var(--mono);
          letter-spacing: 0.05em;
        }

        /* ---------- Adversarial mode ---------- */

        .adv-row {
          display: flex;
          align-items: center;
          gap: 14px;
          margin: 0 0 14px;
          padding: 10px 16px;
          border: 1px solid var(--border);
          border-radius: 12px;
          background: rgba(0, 0, 0, 0.22);
          flex-wrap: wrap;
        }

        .adv-row.is-active {
          border-color: rgba(255, 90, 114, 0.45);
          background: rgba(255, 90, 114, 0.06);
        }

        .adv-label {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--text-mute);
        }

        .adv-row.is-active .adv-label { color: var(--red); }

        .adv-toggle {
          font-size: 12px;
          padding: 7px 14px;
        }

        .adv-toggle.active {
          background: rgba(255, 90, 114, 0.22);
          border-color: rgba(255, 90, 114, 0.6);
          color: #ffc4ce;
        }

        .adv-hint {
          color: var(--text-mute);
          font-size: 12px;
          flex: 1;
          min-width: 200px;
        }

        /* ---------- Cross panel ---------- */

        .cross-panel {
          border: 1px solid rgba(169, 156, 255, 0.4);
          background: var(--surface);
          border-radius: 24px;
          padding: clamp(22px, 4vw, 36px);
          box-shadow: 0 28px 80px rgba(0, 0, 0, 0.42);
          display: flex;
          flex-direction: column;
          gap: 22px;
          animation: rise 0.28s ease both;
        }

        .cross-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }

        .cross-eyebrow {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--accent);
        }

        .cross-titles {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          gap: 18px;
          align-items: center;
        }

        .cross-side { display: flex; flex-direction: column; gap: 8px; }

        .cross-cat {
          align-self: flex-start;
          color: var(--accent);
          border: 1px solid rgba(169, 156, 255, 0.25);
          background: rgba(169, 156, 255, 0.08);
          padding: 5px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-family: var(--mono);
          letter-spacing: 0.05em;
        }

        .cross-title {
          margin: 0;
          font-size: clamp(18px, 2.4vw, 24px);
          letter-spacing: -0.02em;
          line-height: 1.15;
          font-weight: 700;
        }

        .cross-x {
          font-size: 32px;
          color: var(--accent-warm);
          font-weight: 200;
          font-family: var(--mono);
        }

        .cross-prompt-block {
          background: rgba(0, 0, 0, 0.4);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 18px;
          font-family: var(--mono);
          font-size: 12.5px;
          line-height: 1.6;
          color: #d8d2c8;
          white-space: pre-wrap;
          max-height: 240px;
          overflow-y: auto;
        }

        .cross-actions { display: flex; gap: 12px; flex-wrap: wrap; }

        .cross-bodies {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
          border-top: 1px dashed var(--border);
          padding-top: 18px;
        }

        .cross-body { display: flex; flex-direction: column; gap: 10px; }
        .cross-body .label { color: #ffb3c0; font-size: 11px; font-family: var(--mono); text-transform: uppercase; letter-spacing: 0.18em; }
        .cross-body p { color: #e5ded3; font-size: 13.5px; line-height: 1.55; margin: 0; }

        /* ---------- Activity audit (espejo) ---------- */

        .audit {
          border: 1px solid var(--border);
          background: var(--surface);
          border-radius: 14px;
          padding: 22px 24px;
        }

        .audit-empty {
          color: var(--text-dim);
          font-size: 14px;
          line-height: 1.6;
          margin: 0;
        }

        .audit-grid {
          display: grid;
          grid-template-columns: repeat(3, auto) 1fr 1fr;
          gap: 24px;
          align-items: center;
        }

        .audit-stat {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .audit-num {
          font-size: 26px;
          font-weight: 800;
          letter-spacing: -0.03em;
          color: var(--accent);
          line-height: 1;
        }

        .audit-stat:nth-child(3) .audit-num {
          font-size: 16px;
          font-weight: 700;
          color: var(--text);
        }

        .audit-key {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--text-mute);
        }

        .audit-key--warn { color: var(--red); }

        .audit-block { display: flex; flex-direction: column; gap: 8px; }

        .audit-tags { display: flex; flex-wrap: wrap; gap: 6px; }

        .audit-tag {
          font-family: var(--mono);
          font-size: 11px;
          padding: 5px 9px;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface-2);
          color: var(--text-dim);
        }

        .audit-tag--warn {
          border-color: rgba(255, 90, 114, 0.32);
          color: #ffb3bf;
        }

        /* ---------- Exploración y logros ---------- */

        .progress-wrap {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 18px;
        }

        .progress-bar {
          flex: 1;
          height: 6px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.07);
          overflow: hidden;
        }

        .progress-fill {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, #8d7cff, #ff6680);
          transition: width 0.4s ease;
        }

        .progress-num {
          font-family: var(--mono);
          font-size: 11px;
          color: var(--text-dim);
          white-space: nowrap;
          letter-spacing: 0.05em;
        }

        .ach-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .ach {
          font-family: var(--mono);
          font-size: 11px;
          padding: 6px 11px;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface-2);
          color: var(--text-mute);
          opacity: 0.55;
          cursor: default;
        }

        .ach--unlocked {
          opacity: 1;
          color: var(--green);
          border-color: rgba(94, 231, 163, 0.45);
          background: rgba(94, 231, 163, 0.07);
        }

        /* ---------- Personajes dossier ---------- */

        .personajes {
          margin-top: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          border-radius: 18px;
          padding: 22px 24px;
        }

        .pj-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 20px;
        }

        .pj-chip {
          font-size: 13px;
          padding: 7px 14px;
        }

        .pj-chip.active {
          background: rgba(169, 156, 255, 0.22);
          border-color: rgba(169, 156, 255, 0.6);
          color: #d0c8ff;
        }

        .pj-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
        }

        .pj-name {
          margin: 0;
          font-size: 24px;
          letter-spacing: -0.03em;
          font-weight: 800;
        }

        .pj-role {
          font-family: var(--mono);
          font-size: 11px;
          letter-spacing: 0.1em;
          color: var(--accent);
        }

        .pj-count {
          font-family: var(--mono);
          font-size: 11px;
          color: var(--text-mute);
          flex-shrink: 0;
        }

        .pj-line {
          margin: 12px 0 18px;
          color: #ece6dc;
          font-size: 15px;
          line-height: 1.5;
          font-style: italic;
        }

        .pj-empty { color: var(--text-mute); font-size: 14px; margin: 0; }

        .pj-cards {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
          border-top: 1px solid var(--border);
          padding-top: 16px;
        }

        .pj-card-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          text-align: left;
          padding: 12px 16px;
          border-radius: 12px;
        }

        .pj-card-title { font-size: 14px; font-weight: 600; }

        .pj-card-cat {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.06em;
          color: var(--accent);
          flex-shrink: 0;
        }

        /* ---------- Notas privadas ---------- */

        .note {
          margin-top: 22px;
          border-top: 1px dashed var(--border);
          padding-top: 18px;
        }

        .note-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 8px;
        }

        .note-stamp {
          font-family: var(--mono);
          font-size: 10px;
          color: var(--text-mute);
        }

        .note-input {
          width: 100%;
          min-height: 70px;
          resize: vertical;
          border: 1px solid var(--border);
          background: rgba(0, 0, 0, 0.3);
          color: var(--text);
          border-radius: 12px;
          padding: 12px 14px;
          font-family: inherit;
          font-size: 14px;
          line-height: 1.5;
        }

        .note-input:focus {
          outline: none;
          border-color: rgba(169, 156, 255, 0.5);
        }

        /* ---------- Frescura: NEW badge, edición, fecha de carta ---------- */

        .card-meta-row {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 16px;
          flex-wrap: wrap;
        }

        .card-meta-row .category { margin-bottom: 0; }

        .new-badge {
          font-family: var(--mono);
          font-size: 10px;
          letter-spacing: 0.22em;
          padding: 5px 10px;
          border-radius: 999px;
          background: rgba(94, 231, 163, 0.14);
          border: 1px solid rgba(94, 231, 163, 0.55);
          color: var(--green);
        }

        .metric--date {
          color: var(--accent);
          border-color: rgba(169, 156, 255, 0.32);
          background: rgba(169, 156, 255, 0.06);
        }

        .edition-banner {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: baseline;
          margin: 0 0 14px;
          padding: 10px 16px;
          border: 1px solid rgba(94, 231, 163, 0.32);
          border-left: 4px solid var(--green);
          border-radius: 10px;
          background: rgba(94, 231, 163, 0.04);
          font-family: var(--mono);
          font-size: 12px;
        }

        .edition-label {
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--green);
        }

        .edition-date {
          color: var(--text);
          font-weight: 600;
        }

        .edition-count {
          color: var(--text-mute);
          margin-left: auto;
        }

        /* ---------- Responsive ---------- */

        @media (max-width: 900px) {
          .intel-grid { grid-template-columns: 1fr; }
          .intel-row { grid-template-columns: 24px 110px 1fr; }
          .cross-titles { grid-template-columns: 1fr; }
          .cross-x { transform: rotate(90deg); justify-self: center; }
          .cross-bodies { grid-template-columns: 1fr; }
          .audit-grid { grid-template-columns: 1fr 1fr; gap: 18px; }
        }

        @media (max-width: 760px) {
          .app { padding: 24px 14px 48px; }
          .grid { grid-template-columns: 1fr; }
          .modes { flex-direction: column; }
          .controls { align-items: stretch; flex-direction: column; }
          select, button { width: 100%; }
          .intel-foot-row { grid-template-columns: 1fr; gap: 4px; }
          .intel-row { grid-template-columns: 22px 1fr; }
          .intel-row-note { grid-column: 1 / -1; padding-left: 32px; color: var(--text-mute); }
        }
      `}</style>

      <div className="shell">

        {/* ---------- TERMINAL HEADER ---------- */}

        <div className="term-bar">
          <span className="live">Live signal</span>
          <span>Cycle: {intel.cycle}</span>
          <span>Generated: {intel.date}</span>
          <span className={`streak${streak.count >= 3 ? " streak--hot" : ""}`}>
            Racha: {streak.count}d{streak.best > streak.count ? ` · mejor ${streak.best}d` : ""}
          </span>
        </div>

        <section className="hero">
          <div className="eyebrow">Moloch Sonríe · Intelligence Terminal</div>
          <h1>Moloch Deck</h1>
          <p className="subtitle">
            Mapa estratégico de la carrera IA global. Frontier labs, compute, chips, energía,
            geopolítica y trabajo cognitivo, leídos como un único tablero de poder tecnológico.
          </p>
        </section>

        {/* ---------- MOLOCH SIGNAL ---------- */}

        <div className="signal-banner">
          <div className="signal-label">{intel.signal.title} · {intel.date}</div>
          <blockquote>"{intel.signal.quote}"</blockquote>
          <div className="signal-context">{intel.signal.context}</div>
        </div>

        {intel.ticker && intel.ticker.length > 0 && (
          <div className="ticker">
            {intel.ticker.map((line, idx) => (
              <div key={idx} className="ticker-line">
                <span className="ticker-time">{line.time}</span>
                <span>{line.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* ---------- PRIMARY GRID ---------- */}

        <div className="section-label">Primary intelligence · 6 vectors · {intel.date}</div>
        <div className="intel-grid">
          {intel.primary.map((card) => (
            <IntelCard key={card.id} card={card} variant="primary" />
          ))}
        </div>

        {/* ---------- SECONDARY ---------- */}

        <div className="section-label">Secondary indicators · {intel.date}</div>
        <div className="intel-grid intel-grid--secondary">
          {intel.secondary.map((card) => (
            <IntelCard key={card.id} card={card} variant="secondary" />
          ))}
        </div>

        {/* ---------- ESPEJO DE USO ---------- */}

        <div className="section-label">Espejo de uso · últimos 30 días</div>
        <div className="audit">
          {audit.drawCount === 0 ? (
            <p className="audit-empty">
              Sin actividad registrada todavía. El espejo necesita que uses el deck — qué activas
              y, sobre todo, qué evitas.
            </p>
          ) : (
            <div className="audit-grid">
              <div className="audit-stat">
                <span className="audit-num">{audit.drawCount}</span>
                <span className="audit-key">cartas activadas</span>
              </div>
              <div className="audit-stat">
                <span className="audit-num">{audit.expandedPct}%</span>
                <span className="audit-key">copias ampliadas</span>
              </div>
              <div className="audit-stat">
                <span className="audit-num">{audit.topMode || "—"}</span>
                <span className="audit-key">modo dominante</span>
              </div>
              <div className="audit-block">
                <span className="audit-key">Top categorías</span>
                <div className="audit-tags">
                  {audit.topCats.map(([cat, n]) => (
                    <span key={cat} className="audit-tag">{cat} · {n}</span>
                  ))}
                </div>
              </div>
              <div className="audit-block">
                <span className="audit-key audit-key--warn">Evitadas ({audit.avoided.length})</span>
                <div className="audit-tags">
                  {audit.avoided.length === 0 ? (
                    <span className="audit-tag">ninguna — has tocado todas</span>
                  ) : (
                    audit.avoided.slice(0, 5).map((cat) => (
                      <span key={cat} className="audit-tag audit-tag--warn">{cat}</span>
                    ))
                  )}
                  {audit.avoided.length > 5 && (
                    <span className="audit-tag audit-tag--warn">+{audit.avoided.length - 5}</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ---------- EXPLORACIÓN Y LOGROS ---------- */}

        <div className="section-label">Exploración del mazo · {unlockedCount}/{ACHIEVEMENTS.length} logros</div>
        <div className="audit">
          <div className="progress-wrap">
            <span className="progress-num">
              {seenActiveCount}/{ACTIVE_CARDS.length} cartas exploradas
            </span>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${ACTIVE_CARDS.length ? Math.round((seenActiveCount / ACTIVE_CARDS.length) * 100) : 0}%` }}
              />
            </div>
            <span className="progress-num">
              {ACTIVE_CARDS.length ? Math.round((seenActiveCount / ACTIVE_CARDS.length) * 100) : 0}%
            </span>
          </div>
          <div className="ach-grid">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = ach.test(achievementStats);
              return (
                <span
                  key={ach.id}
                  className={`ach${unlocked ? " ach--unlocked" : ""}`}
                  title={ach.hint}
                >
                  {unlocked ? "◆" : "◇"} {ach.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* ---------- CARTA DEL DÍA ---------- */}

        <div className="section-label">Carta del día</div>
        <div className="daily-card">
          <div className="daily-info">
            <div className="daily-eyebrow">{dailyDate} · pinned 24h</div>
            <h3 className="daily-title">{dailyCard.title}</h3>
            <div className="daily-meta">
              {dailyCard.category} · v{dailyCard.vertigo}/5 · b{dailyCard.bullshit}/5
            </div>
          </div>
          <button className="primary daily-action" onClick={activateDailyCard}>
            Activar carta del día
          </button>
        </div>

        {/* ---------- PERSONAJES DOSSIER ---------- */}

        <button
          className="deck-toggle"
          onClick={() => setPersonajesOpen(!personajesOpen)}
          aria-expanded={personajesOpen}
        >
          <span>Dramatis personae · {PERSONAJES.length} actores</span>
          <span className="chev">{personajesOpen ? "△ Ocultar" : "▽ Abrir"}</span>
        </button>

        {personajesOpen && (
          <section className="personajes">
            <div className="pj-chips">
              {PERSONAJES.map((p) => (
                <button
                  key={p.id}
                  className={`pj-chip${p.id === selectedPersonaje ? " active" : ""}`}
                  onClick={() => setSelectedPersonaje(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div className="pj-dossier">
              <div className="pj-head">
                <div>
                  <h3 className="pj-name">{activePersonaje.name}</h3>
                  <span className="pj-role">{activePersonaje.role}</span>
                </div>
                <span className="pj-count">{personajeCards.length} cartas</span>
              </div>
              <p className="pj-line">{activePersonaje.line}</p>

              {personajeCards.length === 0 ? (
                <p className="pj-empty">Ninguna carta lo nombra todavía.</p>
              ) : (
                <ul className="pj-cards">
                  {personajeCards.map((card) => (
                    <li key={card.id}>
                      <button className="pj-card-btn" onClick={() => openCardInDeck(card)}>
                        <span className="pj-card-title">{card.title}</span>
                        <span className="pj-card-cat">{card.category}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* ---------- DECK TOGGLE ---------- */}

        <button
          className="deck-toggle"
          onClick={() => setDeckOpen(!deckOpen)}
          aria-expanded={deckOpen}
        >
          <span>Conversation Deck · {ACTIVE_CARDS.length} cartas</span>
          <span className="chev">{deckOpen ? "△ Ocultar" : "▽ Abrir"}</span>
        </button>

        {deckOpen && (
          <section className="deck-section">
            <div className={`adv-row${adversarialMode ? " is-active" : ""}`}>
              <span className="adv-label">{adversarialMode ? "Adversario · ON" : "Adversario · OFF"}</span>
              <button
                className={`adv-toggle${adversarialMode ? " active" : ""}`}
                onClick={() => setAdversarialMode(!adversarialMode)}
              >
                {adversarialMode ? "Desactivar" : "Defiende lo contrario"}
              </button>
              <span className="adv-hint">
                Si está activo, los prompts copiados pedirán defender la tesis opuesta.
              </span>
            </div>

            <div className="modes">
              {MODE_LIST.map((mode) => (
                <button
                  key={mode}
                  className={`mode-btn${activeMode === mode ? " active" : ""}`}
                  onClick={() => selectMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>

            <section className="controls">
              <select
                value={selectedCategory}
                onChange={(event) => {
                  setSelectedCategory(event.target.value);
                  setShowFavorites(false);
                  setCrossedCards(null);
                  resetCopyState();
                }}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>

              <button className="primary" onClick={drawCard}>
                Robar carta
              </button>

              <button onClick={drawSimilarCard}>
                Más como esta
              </button>

              {RECENT_CARDS.length > 0 && (
                <button onClick={drawRecent}>
                  Robar reciente
                </button>
              )}

              <button onClick={crossTwoCards}>
                Cruzar dos cartas
              </button>

              <button onClick={copyPrompt}>
                {copied ? "Prompt copiado" : "Copiar prompt"}
              </button>

              <button onClick={copyExpandedPrompt}>
                {copiedExpanded ? "Prompt ampliado copiado" : "Copiar prompt ampliado"}
              </button>

              <button onClick={shareCard}>
                {copiedShare ? "Carta compartida" : "Compartir carta"}
              </button>

              <button onClick={toggleFavorite}>
                {isFavorite ? "Quitar favorita" : "Guardar favorita"}
              </button>

              <button onClick={() => setShowFavorites(!showFavorites)}>
                {showFavorites ? "Volver a la carta" : `Favoritas (${favorites.length})`}
              </button>
            </section>

            {LATEST_EDITION && (
              <div className="edition-banner">
                <span className="edition-label">Última edición</span>
                <span className="edition-date">{editionFull(LATEST_EDITION)}</span>
                <span className="edition-count">{RECENT_CARDS.length} cartas nuevas</span>
              </div>
            )}

            <p className="counter">
              {crossedCards
                ? "Intersección activa · dos cartas cruzadas"
                : `Cartas disponibles en esta selección: ${filteredCards.length} / ${ACTIVE_CARDS.length}`}
            </p>

            {crossedCards ? (
              <article className="cross-panel">
                <header className="cross-head">
                  <span className="cross-eyebrow">Intersección · {crossedCards.a.category} × {crossedCards.b.category}</span>
                  <button onClick={() => setCrossedCards(null)}>Cerrar cruce</button>
                </header>

                <div className="cross-titles">
                  <div className="cross-side">
                    <span className="cross-cat">Carta A · {crossedCards.a.category}</span>
                    <h3 className="cross-title">{crossedCards.a.title}</h3>
                  </div>
                  <div className="cross-x">×</div>
                  <div className="cross-side">
                    <span className="cross-cat">Carta B · {crossedCards.b.category}</span>
                    <h3 className="cross-title">{crossedCards.b.title}</h3>
                  </div>
                </div>

                <pre className="cross-prompt-block">{buildCrossPrompt(crossedCards.a, crossedCards.b)}</pre>

                <div className="cross-actions">
                  <button className="primary" onClick={copyCrossPrompt}>
                    {copiedCross ? "Cruce copiado" : "Copiar prompt cruzado"}
                  </button>
                  <button onClick={crossTwoCards}>
                    Otro cruce
                  </button>
                </div>

                <div className="cross-bodies">
                  <div className="cross-body">
                    <div className="label">Idea A</div>
                    <p>{crossedCards.a.coreIdea}</p>
                    <div className="label">Pregunta A</div>
                    <p>{crossedCards.a.question}</p>
                  </div>
                  <div className="cross-body">
                    <div className="label">Idea B</div>
                    <p>{crossedCards.b.coreIdea}</p>
                    <div className="label">Pregunta B</div>
                    <p>{crossedCards.b.question}</p>
                  </div>
                </div>
              </article>
            ) : showFavorites && favoriteCards.length === 0 ? (
              <div className="empty">
                Todavía no has guardado favoritas. Moloch está decepcionado, pero se recuperará.
              </div>
            ) : (
              visibleCards.map((card) => (
                <article className="card" key={card.id}>
                  <div className="card-meta-row">
                    <span className="category">{card.category}</span>
                    {isNewCard(card) && <span className="new-badge">NEW</span>}
                  </div>
                  <h2>{card.title}</h2>

                  <div className="grid">
                    <section className="section">
                      <div className="label">Idea central</div>
                      <p>{card.coreIdea}</p>
                    </section>

                    <section className="section">
                      <div className="label">Por qué importa</div>
                      <p>{card.whyItMatters}</p>
                    </section>

                    <section className="section full">
                      <div className="label">Pregunta incómoda</div>
                      <p>{card.question}</p>
                    </section>

                    <section className="section full">
                      <div className="label">Prompt listo para IA</div>
                      <p className="prompt">{card.prompt}</p>
                    </section>
                  </div>

                  <div className="metrics">
                    <div className="metric">Carta: {card.id} / {ACTIVE_CARDS.length}</div>
                    <div className="metric">Vértigo: {card.vertigo}/5</div>
                    <div className="metric">Bullshit: {card.bullshit}/5</div>
                    {card.horizon === "dated" && card.addedOn && (
                      <div className="metric metric--date">lectura de {editionMonth(card.addedOn)}</div>
                    )}
                  </div>

                  <div className="note">
                    <div className="note-head">
                      <span className="label">Nota privada</span>
                      {notes[card.id]?.updated && (
                        <span className="note-stamp">Guardada {formatStamp(notes[card.id].updated)}</span>
                      )}
                    </div>
                    <textarea
                      className="note-input"
                      placeholder="Tu lectura, con quién la usaste, qué pasó. Solo en este navegador."
                      value={notes[card.id]?.text || ""}
                      onChange={(event) => saveNote(card.id, event.target.value)}
                    />
                  </div>
                </article>
              ))
            )}
          </section>
        )}
      </div>
    </main>
  );
}
