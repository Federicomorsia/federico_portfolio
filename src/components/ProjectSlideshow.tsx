"use client";

import { FC, useEffect, useRef, useState } from "react";
import { ImageField } from "@prismicio/client";
import { PrismicNextImage } from "@prismicio/next";

export type SlideMedia =
  | { kind: "image"; image: ImageField }
  | { kind: "video"; url: string };

interface ProjectSlideshowProps {
  media: SlideMedia[];
  /** Ritardo in ms del primo cambio automatico su touch, per sfasare le due colonne. */
  offset?: number;
}

const FADE = 120; // ms, dissolvenza su desktop
const SLIDE = 500; // ms, scorrimento su touch
const AUTOPLAY = 3000; // ms tra un cambio automatico e l'altro su touch
// Accelera e rallenta in modo simmetrico: nessun effetto molla o rimbalzo
const EASE = "cubic-bezier(0.45, 0, 0.55, 1)";

/** Video muto in loop che parte solo quando è l'elemento visibile. */
const SlideVideo: FC<{ url: string; visible: boolean }> = ({
  url,
  visible,
}) => {
  const ref = useRef<HTMLVideoElement>(null);

  // React non scrive l'attributo "muted" nell'HTML: senza, iPhone può rifiutare l'autoplay
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute("muted", "");
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (visible) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [visible]);

  return (
    <video
      ref={ref}
      // "#t=0.001" fa mostrare il primo fotogramma anche prima che il video parta
      // (o se il telefono blocca l'autoplay), invece di un riquadro vuoto
      src={`${url}#t=0.001`}
      muted
      loop
      playsInline
      autoPlay={visible}
      // I file sono pesanti: quelli non visibili scaricano solo l'inizio, per il primo fotogramma
      preload={visible ? "auto" : "metadata"}
      className="block h-full w-full object-cover"
    />
  );
};

/** Immagine o video che riempie il riquadro 3:2. */
const Slide: FC<{ item: SlideMedia; visible: boolean; near: boolean }> = ({
  item,
  visible,
  near,
}) =>
  item.kind === "image" ? (
    <PrismicNextImage
      field={item.image}
      className="block h-full w-full object-cover"
      sizes="(max-width: 767px) 100vw, 50vw"
      loading={near ? "eager" : "lazy"}
      draggable={false}
    />
  ) : (
    <SlideVideo url={item.url} visible={visible} />
  );

/**
 * Desktop: un elemento alla volta con dissolvenza rapida. Il cursore diventa ← o →
 * a seconda della metà su cui si trova e il clic va indietro o avanti.
 */
const FadeSlideshow: FC<{ media: SlideMedia[] }> = ({ media }) => {
  const n = media.length;
  const [index, setIndex] = useState(0);
  const [side, setSide] = useState<"left" | "right" | null>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const sliding = n > 1;

  const moveCursor = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    setSide(x < rect.width / 2 ? "left" : "right");
    if (cursorRef.current) {
      cursorRef.current.style.transform = `translate(${x}px, ${e.clientY - rect.top}px) translate(-50%, -50%)`;
    }
  };

  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dir = e.clientX - rect.left < rect.width / 2 ? -1 : 1;
    setIndex((i) => (i + dir + n) % n);
  };

  return (
    <div
      className={`relative aspect-[3/2] overflow-hidden ${sliding ? "cursor-none select-none" : ""}`}
      onMouseMove={sliding ? moveCursor : undefined}
      onMouseLeave={() => setSide(null)}
      onClick={sliding ? onClick : undefined}
    >
      {media.map((item, i) => {
        const visible = i === index;
        // Carica subito quello visibile e i vicini, gli altri quando servono
        const near =
          visible || i === (index + 1) % n || i === (index - 1 + n) % n;
        return (
          <div
            key={i}
            className="absolute inset-0"
            style={{
              opacity: visible ? 1 : 0,
              transition: `opacity ${FADE}ms ease-out`,
              pointerEvents: visible ? "auto" : "none",
            }}
            aria-hidden={!visible}
          >
            <Slide item={item} visible={visible} near={near} />
          </div>
        );
      })}

      {sliding && (
        <span
          ref={cursorRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-10 text-display text-primary"
          style={{ mixBlendMode: "difference", opacity: side ? 1 : 0 }}
        >
          {side === "left" ? "←" : "→"}
        </span>
      )}
    </div>
  );
};

/**
 * Touch: gli elementi scorrono in orizzontale. Lo swipe segue il dito e al rilascio
 * passa al successivo o al precedente (o torna dov'era se lo swipe è corto);
 * in più cambia da solo ogni 3 secondi, solo quando è sullo schermo e non lo si tocca.
 * Il primo e l'ultimo elemento sono ripetuti ai due capi, così il giro continua senza salti.
 */
const SwipeSlideshow: FC<{ media: SlideMedia[]; offset: number }> = ({
  media,
  offset,
}) => {
  const n = media.length;
  const sliding = n > 1;
  const slides = sliding ? [media[n - 1], ...media, media[0]] : media;

  const [pos, setPos] = useState(sliding ? 1 : 0); // posizione nella lista con le copie
  const [animate, setAnimate] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [touching, setTouching] = useState(false);
  const [inView, setInView] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const firstRun = useRef(true);
  const touch = useRef<{
    x: number;
    y: number;
    t: number;
    axis: "x" | "y" | null;
  } | null>(null);

  useEffect(() => {
    setReduceMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const box = boxRef.current;
    if (!box) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.5 },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  const go = (dir: 1 | -1) => {
    if (moving.current) return;
    moving.current = true;
    setAnimate(true);
    setPos((p) => p + dir);
  };

  const onTransitionEnd = (e: React.TransitionEvent) => {
    if (e.target !== e.currentTarget) return;
    moving.current = false;
    // Arrivati su una copia, si torna senza animazione sull'elemento vero
    if (pos === 0) {
      setAnimate(false);
      setPos(n);
    } else if (pos === n + 1) {
      setAnimate(false);
      setPos(1);
    }
  };

  // Cambio automatico
  useEffect(() => {
    if (!sliding || !inView || touching || reduceMotion) return;
    const delay = firstRun.current ? AUTOPLAY + offset : AUTOPLAY;
    const timer = window.setTimeout(() => {
      firstRun.current = false;
      go(1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pos, inView, touching, reduceMotion, sliding, offset]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!sliding || moving.current) return;
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: null };
    setTouching(true);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const start = touch.current;
    if (!start) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Decide una volta sola se è uno swipe orizzontale o uno scroll della pagina
    if (!start.axis && Math.hypot(dx, dy) > 8)
      start.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (start.axis === "x") {
      setAnimate(false);
      setDragX(dx);
    }
  };

  const onTouchEnd = () => {
    const start = touch.current;
    touch.current = null;
    setTouching(false);
    if (!start || start.axis !== "x") return;
    // Ogni swipe vero cambia immagine; i movimenti minimi tornano a posto senza animazione
    const passed = Math.abs(dragX) > 30;
    setDragX(0);
    if (passed && dragX !== 0) {
      go(dragX < 0 ? 1 : -1);
    } else {
      setAnimate(false); // torna al suo posto, di scatto
    }
  };

  const current = sliding ? (pos - 1 + n) % n : 0;

  return (
    <div
      ref={boxRef}
      className="relative aspect-[3/2] select-none overflow-hidden"
      style={{ touchAction: "pan-y", overscrollBehaviorX: "none" }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      <div
        className="flex h-full"
        style={{
          transform: `translateX(calc(${-pos * 100}% + ${dragX}px))`,
          transition: animate ? `transform ${SLIDE}ms ${EASE}` : "none",
        }}
        onTransitionEnd={onTransitionEnd}
      >
        {slides.map((item, i) => {
          const real = sliding ? (i - 1 + n) % n : i;
          const visible = i === pos;
          const near = Math.abs(i - pos) <= 1 || real === current;
          return (
            <div
              key={i}
              className="h-full w-full shrink-0"
              aria-hidden={!visible}
            >
              <Slide item={item} visible={visible} near={near} />
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Su schermi touch scorre con swipe e cambio automatico, altrimenti dissolvenza e clic. */
const ProjectSlideshow: FC<ProjectSlideshowProps> = ({ media, offset = 0 }) => {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: none) and (pointer: coarse)");
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isTouch ? (
    <SwipeSlideshow media={media} offset={offset} />
  ) : (
    <FadeSlideshow media={media} />
  );
};

export default ProjectSlideshow;
