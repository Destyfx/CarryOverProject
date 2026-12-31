import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Carryover by Destiny Eze',
  description:
    'Turn unfinished 2026 goals into a realistic, guilt-free 2027 roadmap with gentle weekly check-ins.',
  openGraph: {
    title: 'Carryover by Destiny Eze',
    description:
      'Turn unfinished 2026 goals into a realistic, guilt-free 2027 roadmap with gentle weekly check-ins.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Carryover by Destiny Eze',
    description:
      'Turn unfinished 2026 goals into a realistic, guilt-free 2027 roadmap with gentle weekly check-ins.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakartaSans.variable}`}
    >
      <body
        className="min-h-screen bg-[#F6F7F6] text-[#1E2421] font-sans antialiased selection:bg-[#DCE6E2] selection:text-[#1E2421]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
