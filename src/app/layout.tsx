import { PrismicPreview } from "@prismicio/next";
import { repositoryName } from "@/prismicio";
import localFont from 'next/font/local'
import Script from 'next/script'

import Footer from "@/components/footer";
import IntroLoader, { FACE_SRC, introBootScript } from "@/components/IntroLoader";

import "./global.css";
import { readTheme } from "@/lib/themeStore";
import { themeToCss } from "@/lib/theme";

// ABC Diatype Widths: font variabile con larghezza (50–200) e peso (200–1000),
// ridotto ai caratteri latini (per rigenerarlo: scripts/build-diatype-font.sh).
const diatype = localFont({
  src: './fonts/ABCDiatypeWidthsVariable.woff2',
  weight: '200 1000',
  style: 'normal',
  display: 'swap',
  variable: '--font-diatype',
  declarations: [{ prop: 'font-stretch', value: '50% 200%' }],
})

// Corsivo originale in un file a parte, non precaricato: il browser lo scarica
// solo nelle pagine che hanno testo in corsivo (vedi la regola su em/i in global.css).
const diatypeItalic = localFont({
  src: './fonts/ABCDiatypeWidthsVariable-Italic.woff2',
  weight: '200 1000',
  style: 'italic',
  display: 'swap',
  preload: false,
  variable: '--font-diatype-italic',
  declarations: [{ prop: 'font-stretch', value: '50% 200%' }],
})


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Letto quando la pagina viene generata (build o ISR), non a ogni visita
  const theme = await readTheme();

  return (
    <html lang="en" className={`${diatype.variable} ${diatypeItalic.variable} font-sans`} suppressHydrationWarning>
      <head>
        {/* Decide prima del primo disegno se mostrare il loading (solo prima visita della sessione) */}
        <script dangerouslySetInnerHTML={{ __html: introBootScript }} />
        <link rel="preload" as="image" href={FACE_SRC} type="image/webp" />
        {/* Colori del tema scelto dalla pagina nascosta, scritti direttamente nell'HTML */}
        <style dangerouslySetInnerHTML={{ __html: themeToCss(theme) }} />
      </head>
      <body className="min-h-screen flex flex-col p-4 md:p-8 bg-background">
        <IntroLoader />
        <main className="flex-1">
          {children}
        </main>
        <Footer />
        <PrismicPreview repositoryName={repositoryName} />
        
        {/* Google Analytics */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-KWT373PM1N"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-KWT373PM1N');
          `}
        </Script>
      </body>
    </html>
  );
}
