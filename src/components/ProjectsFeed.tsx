import { FC } from "react";
import { Content, LinkField, RichTextField } from "@prismicio/client";
import { PrismicRichText } from "@prismicio/react";
import { PrismicNextLink } from "@prismicio/next";

import { getPage } from "@/prismicio";
import ProjectSlideshow, { SlideMedia } from "@/components/ProjectSlideshow";

interface ProjectsFeedProps {
  items: Content.ProjectslistSlice[];
}

type DocLink = { link_type: "Document"; uid?: string };

/** Il primo link a un documento Prismic dentro una voce dell'elenco progetti. */
const getDocumentLink = (
  field: RichTextField,
): (LinkField & DocLink) | null => {
  for (const block of field) {
    if (!("spans" in block)) continue;
    for (const span of block.spans) {
      if (span.type === "hyperlink" && span.data.link_type === "Document") {
        return span.data as LinkField & DocLink;
      }
    }
  }
  return null;
};

/** Indirizzo di un file caricato (video mp4/mov), se il campo è compilato. */
const mediaUrl = (field: unknown): string | null => {
  const f = field as { url?: string } | undefined;
  return f?.url || null;
};

/**
 * I paragrafi pari del testo: la prima riga parte dalla prima colonna, le altre
 * dalla seconda. Il rientro (padding) è una colonna della griglia a 4 più lo spazio
 * tra le colonne (0.3rem), calcolato sulla larghezza intera del testo.
 * Il text-indent in % invece si calcola sulla larghezza del paragrafo già ridotta
 * dal padding: per tornare esattamente a sinistra serve (larghezza + 0.3rem) / 3.
 */
const EVEN_PARAGRAPH =
  "md:pl-[calc((100%-0.9rem)/4+0.3rem)] md:[text-indent:calc((100%+0.3rem)/-3)]";

const smallText = {
  paragraph: ({ children }: { children: React.ReactNode }) => (
    <p className="text-small text-primary">{children}</p>
  ),
  hyperlink: ({
    node,
    children,
  }: {
    node: { data: LinkField };
    children: React.ReactNode;
  }) => (
    <PrismicNextLink
      field={node.data}
      className="text-primary underline underline-offset-2 hover:text-accent"
    >
      {children}
    </PrismicNextLink>
  ),
};

/**
 * Tutti i progetti uno sotto l'altro nella pagina progetti.
 * L'ordine e i titoli vengono dall'elenco della pagina "projects" su Prismic;
 * il contenuto di ogni progetto viene dal documento a cui punta il link.
 * Le voci che puntano a pagine senza progetto (es. "Back home") restano link.
 */
const ProjectsFeed: FC<ProjectsFeedProps> = async ({ items }) => {
  const entries = await Promise.all(
    items.map(async (item) => {
      const field = item.primary.ProjectsList;
      const link = getDocumentLink(field);
      const doc = link?.uid ? await getPage(link.uid) : null;
      const project = doc?.data.slices.find(
        (s) => s.slice_type === "project_page",
      ) as Content.ProjectPageSlice | undefined;
      return { item, field, uid: link?.uid, project };
    }),
  );

  // Voci che non puntano a un progetto (es. "Back home"): stanno in cima, fisse
  const links = entries
    .filter((e) => !e.project || !e.uid)
    .map(
      (e) =>
        e.field.filter(
          (block) => "text" in block && block.text.trim() !== "",
        ) as RichTextField,
    )
    .filter((field) => field.length > 0);

  const renderLinks = (tabbable: boolean) =>
    links.map((field, i) => (
      <PrismicRichText
        key={i}
        field={field}
        components={{
          listItem: ({ children }) => <p>{children}</p>,
          list: ({ children }) => <div>{children}</div>,
          hyperlink: ({ node, children }) => (
            <PrismicNextLink
              field={node.data}
              tabIndex={tabbable ? undefined : -1}
              className="text-primary underline underline-offset-2 hover:text-accent"
            >
              {children}
            </PrismicNextLink>
          ),
        }}
      />
    ));

  return (
    <div className="pb-16">
      {links.length > 0 && (
        <>
          <nav
            className="fixed left-4 top-4 z-[9999] text-display text-primary md:left-8 md:top-8"
            style={{ mixBlendMode: "difference" }}
          >
            {renderLinks(true)}
          </nav>
          {/* Copia invisibile che occupa lo stesso spazio, così il primo progetto non finisce sotto */}
          <div aria-hidden className="invisible mb-12 text-display">
            {renderLinks(false)}
          </div>
        </>
      )}

      {entries.map(({ item, uid, project }, i) => {
        if (!project || !uid) return null;

        const p = project.primary;
        // Immagini e video caricati vanno insieme negli slideshow, nell'ordine di prima:
        // video in alto, immagini, video in basso. Il video YouTube resta un link.
        const media: SlideMedia[] = [];
        for (const url of [mediaUrl(p.videotop), mediaUrl(p.videotop_2)]) {
          if (url) media.push({ kind: "video", url });
        }
        for (const image of [
          p.ProjectImg,
          p.ProjectImg2,
          p.ProjectImg3,
          p.ProjectImg4,
          p.ProjectImg5,
        ]) {
          if (image?.url) media.push({ kind: "image", image });
        }
        const bottom = mediaUrl(p.videobottom);
        if (bottom) media.push({ kind: "video", url: bottom });

        const youtube = p.video?.embed_url || null;

        return (
          // Griglia a 4 colonne: le immagini ne occupano 2 ciascuna, i testi tutte e 4
          // (su mobile i paragrafi pari restano a tutta larghezza)
          <article
            key={item.id ?? i}
            id={uid}
            className="mb-16 grid scroll-mt-4 grid-cols-4 gap-x-[0.3rem] md:mb-28 md:scroll-mt-8"
          >
            {/* Testi a tutta larghezza; i paragrafi pari partono dalla seconda colonna */}
            <div
              className="col-span-4 grid grid-cols-4 gap-x-[0.3rem]"
              style={{ mixBlendMode: "difference" }}
            >
              {p.ProjectText.map((block, b) => {
                // Conto solo i paragrafi con del testo: quelli vuoti servono da spazio
                const isText = (x: (typeof p.ProjectText)[number]) =>
                  x.type === "paragraph" && x.text.trim() !== "";
                const paragraphNumber = p.ProjectText.slice(0, b + 1).filter(
                  isText,
                ).length;
                const even = isText(block) && paragraphNumber % 2 === 0;
                const first = isText(block) && paragraphNumber === 1;
                return (
                  <div key={b} className="col-span-4">
                    <PrismicRichText
                      field={[block] as RichTextField}
                      components={{
                        paragraph: ({ children }) => (
                          <p
                            className={`relative mb-4 break-words text-display text-primary ${even ? EVEN_PARAGRAPH : ""}`}
                          >
                            {/* Rettangolino sul bordo sinistro della pagina, all'altezza della prima riga */}
                            {first && (
                              <span
                                aria-hidden
                                className="absolute -left-4 top-[0.17em] h-[0.87em] w-2 bg-primary md:-left-8 md:w-3"
                              />
                            )}
                            {children}
                          </p>
                        ),
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Crediti e link al video YouTube, sotto al testo */}
            {(youtube || p.Credits.length > 0) && (
              <div
                className="col-span-4 mt-4 space-y-1"
                style={{ mixBlendMode: "difference" }}
              >
                {youtube && (
                  <p className="text-small text-primary">
                    <a
                      href={youtube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline underline-offset-2 hover:text-accent"
                    >
                      Video ↗
                    </a>
                  </p>
                )}
                <PrismicRichText field={p.Credits} components={smallText} />
              </div>
            )}

            {/* Due slideshow affiancati e indipendenti: contenuti alternati tra le colonne */}
            {media.length > 0 && (
              <div className="col-span-4 mt-12 md:col-span-2">
                <ProjectSlideshow media={media.filter((_, n) => n % 2 === 0)} />
              </div>
            )}
            {media.length > 1 && (
              <div className="col-span-4 mt-4 md:col-span-2 md:mt-12">
                {/* Su touch la colonna destra cambia 1,5 s dopo la sinistra */}
                <ProjectSlideshow
                  media={media.filter((_, n) => n % 2 === 1)}
                  offset={1500}
                />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};

export default ProjectsFeed;
