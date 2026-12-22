import { PrismicPreview } from "@prismicio/next";
import { repositoryName } from "@/prismicio";
import localFont from 'next/font/local'
import Script from 'next/script'

import Footer from "@/components/footer";

import "./global.css";
import { readTheme } from "@/lib/themeStore";
import { themeToCss } from "@/lib/theme";

const jetbrainsMono = localFont({
  src: [
    {
      path: './fonts/JetBrainsMono-Regular.woff2',
      weight: '400',
      style: 'normal',
    },
    {
      path: './fonts/JetBrainsMono-Medium.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: './fonts/JetBrainsMono-SemiBold.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: './fonts/JetBrainsMono-Bold.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-jetbrains-mono'
})


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Letto quando la pagina viene generata (build o ISR), non a ogni visita
  const theme = await readTheme();

  return (
    <html lang="en" className={`${jetbrainsMono.variable} font-mono`}>
      <head>
        {/* Colori del tema scelto dalla pagina nascosta, scritti direttamente nell'HTML */}
        <style dangerouslySetInnerHTML={{ __html: themeToCss(theme) }} />
      </head>
      <body className="min-h-screen flex flex-col p-4 md:p-8 bg-background">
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
