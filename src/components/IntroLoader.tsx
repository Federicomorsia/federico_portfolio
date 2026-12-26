"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";

/** Sequenza di fotogrammi della testa, generata con scripts/render-loader-face.py */
export const FACE_SRC = "/loader/face-v3.webp";
// Valori stampati dallo script: 46 fotogrammi da profilo sinistro a profilo destro (uno ogni 4°),
// disposti in una griglia di COLS x ROWS
const FRAMES = 46;
const COLS = 7;
const ROWS = 7;
const FRAME_W = 302;
const FRAME_H = 344;

// Tempi in secondi. Le fasi si sovrappongono: nessun movimento si ferma del tutto
// prima che parta il successivo, così non ci sono pause morte.
const SCALE_IN_SPEED = 9; // molla senza rimbalzo: ~95% della grandezza in 0,5 s
const SWAY_START = 0.05; // la testa ruota già mentre compare
const SWAY_DURATION = 2.5; // un'unica rotazione di 180°: dal profilo sinistro a quello destro
// La testa inizia a rimpicciolirsi quando la rotazione sta rallentando (al 72%)
const EXIT_START = SWAY_START + SWAY_DURATION * 0.72;
const EXIT_DURATION = 0.75;
// Testi, misurati fotogramma per fotogramma sul video di riferimento (reference/loading.mov):
// ogni scritta esce da dietro un bordo invisibile sul lato verso la faccia, scorrendo
// di tutta la sua larghezza con una frenata esponenziale (easeOutExpo, ~1 s);
// all'uscita rientra dietro lo stesso bordo accelerando (easeInExpo, 0,5 s)
// e finisce mentre la faccia è ormai piccola.
const TEXT_IN_START = 0;
const TEXT_IN_DURATION = 1;
const TEXT_EXIT_DURATION = 0.5;
const TEXT_EXIT_START = EXIT_START + EXIT_DURATION - TEXT_EXIT_DURATION - 0.1;
const FADE_START = EXIT_START + EXIT_DURATION - 0.2;
const FADE_DURATION = 0.35;
const TOTAL = FADE_START + FADE_DURATION;
const MAX_IMAGE_WAIT = 2500; // ms: con una rete lenta si parte comunque

export const INTRO_STORAGE_KEY = "fm-intro";

/**
 * Script inline nel <head>: decide prima del primo disegno della pagina se il
 * loading va mostrato (solo alla prima visita della sessione).
 * Con ?intro nell'indirizzo parte sempre: utile per rivederlo.
 */
export const introBootScript = `try{var f=/[?&]intro(=|&|$)/.test(location.search);document.documentElement.classList.add(!f&&sessionStorage.getItem("${INTRO_STORAGE_KEY}")?"intro-seen":"intro-playing")}catch(e){document.documentElement.classList.add("intro-seen")}`;

/** Molla smorzata criticamente (senza rimbalzo) da 0 a 1 */
const springIn = (t: number) =>
  1 - (1 + SCALE_IN_SPEED * t) * Math.exp(-SCALE_IN_SPEED * t);
const easeInCubic = (x: number) => x * x * x;
const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const easeInExpo = (x: number) => (x <= 0 ? 0 : Math.pow(2, 10 * (x - 1)));
const easeInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** background-position del fotogramma `i` nella griglia */
const framePosition = (i: number) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
};

export default function IntroLoader() {
  const root = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const frameA = useRef<HTMLDivElement>(null);
  const frameB = useRef<HTMLDivElement>(null);
  const wordLeft = useRef<HTMLSpanElement>(null);
  const wordRight = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);
  const pathname = usePathname();
  const startPath = useRef(pathname);

  useEffect(() => {
    const html = document.documentElement;
    if (html.classList.contains("intro-seen")) {
      setDone(true);
      return;
    }
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {}

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let raf = 0;
    let cancelled = false;

    // Due livelli sovrapposti: il fotogramma corrente e il successivo, che si sfuma
    // sopra in proporzione. Così la rotazione resta fluida anche tra un fotogramma e l'altro.
    const setFrame = (position: number) => {
      const p = Math.min(FRAMES - 1, Math.max(0, position));
      const i = Math.floor(p);
      const next = Math.min(FRAMES - 1, i + 1);
      if (frameA.current)
        frameA.current.style.backgroundPosition = framePosition(i);
      if (frameB.current) {
        frameB.current.style.backgroundPosition = framePosition(next);
        frameB.current.style.opacity = String(p - i);
      }
    };

    // Quanto ogni scritta è nascosta dietro il suo bordo: 0 = tutta fuori, 1 = tutta dentro.
    // La scritta di sinistra rientra verso destra, quella di destra verso sinistra.
    const setWords = (hidden: number) => {
      const h = Math.min(1, Math.max(0, hidden)) * 100;
      if (wordLeft.current)
        wordLeft.current.style.transform = `translateX(${h}%)`;
      if (wordRight.current)
        wordRight.current.style.transform = `translateX(${-h}%)`;
    };

    const run = () => {
      const el = root.current;
      const head = face.current;
      if (!el || !head) return;
      el.classList.add("intro-run");
      const start = performance.now();
      const total = reduceMotion ? 1.2 : TOTAL;

      const tick = (now: number) => {
        const t = (now - start) / 1000;

        if (reduceMotion) {
          head.style.transform = "scale(1)";
          setFrame((FRAMES - 1) / 2); // ferma, frontale
          setWords(0);
          el.style.opacity = String(1 - clamp01((t - 0.85) / FADE_DURATION));
        } else {
          // Compare da zero con una molla; esce accelerando mentre la rotazione rallenta
          const scale =
            springIn(Math.max(0, t)) *
            (1 - easeInCubic(clamp01((t - EXIT_START) / EXIT_DURATION)));
          head.style.transform = `scale(${scale})`;

          // Testi: escono frenando, poi rientrano accelerando mentre la faccia si rimpicciolisce
          setWords(
            1 -
              easeOutExpo(clamp01((t - TEXT_IN_START) / TEXT_IN_DURATION)) +
              easeInExpo(clamp01((t - TEXT_EXIT_START) / TEXT_EXIT_DURATION)),
          );

          const phase = clamp01((t - SWAY_START) / SWAY_DURATION);
          setFrame((FRAMES - 1) * easeInOutSine(phase));

          el.style.opacity = String(
            1 - clamp01((t - FADE_START) / FADE_DURATION),
          );
        }

        if (t < total) raf = requestAnimationFrame(tick);
        else setDone(true);
      };
      raf = requestAnimationFrame(tick);
    };

    // Si parte quando l'immagine è pronta (o dopo MAX_IMAGE_WAIT)
    const img = new Image();
    img.src = FACE_SRC;
    Promise.race([
      img.decode().catch(() => undefined),
      wait(MAX_IMAGE_WAIT),
    ]).then(() => {
      if (!cancelled) run();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  // "intro-playing" ritarda la scritta "draw something" della home: la si toglie
  // solo cambiando pagina, così sulla pagina attuale l'animazione non salta.
  useEffect(() => {
    if (done && pathname !== startPath.current) {
      document.documentElement.classList.remove("intro-playing");
    }
  }, [done, pathname]);

  if (done) return null;

  const layerStyle: CSSProperties = {
    backgroundImage: `url(${FACE_SRC})`,
    backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
    backgroundPosition: framePosition(0), // primo fotogramma: profilo, sguardo a sinistra
  };

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="intro fixed inset-0 z-[10000] flex items-center justify-center gap-[10px] bg-background px-4 font-sans text-small sm:gap-8 sm:px-8"
    >
      {/* Il contenitore taglia la scritta: il bordo verso la faccia è quello da cui esce */}
      <span className="intro-word" style={{ mixBlendMode: "difference" }}>
        <span
          ref={wordLeft}
          className="intro-word-inner intro-word-left text-primary"
        >
          Federico Morsia
        </span>
      </span>
      <div
        ref={face}
        className="intro-face shrink-0"
        style={{ aspectRatio: `${FRAME_W} / ${FRAME_H}` }}
      >
        <div ref={frameA} className="intro-frame" style={layerStyle} />
        <div
          ref={frameB}
          className="intro-frame"
          style={{ ...layerStyle, opacity: 0 }}
        />
      </div>
      <span className="intro-word" style={{ mixBlendMode: "difference" }}>
        <span
          ref={wordRight}
          className="intro-word-inner intro-word-right text-primary"
        >
          Portfolio
        </span>
      </span>
    </div>
  );
}
