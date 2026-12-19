import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/components/shell/theme";

export const metadata: Metadata = {
  title: {
    default: "Tavo — Make every task count.",
    template: "%s · Tavo",
  },
  description:
    "Tavo is a focused task and goal management workspace: lists, due dates, progress and lightweight sharing — calm, fast and private.",
  applicationName: "Tavo",
  manifest: undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#101114" },
  ],
};

// Applies the persisted theme before first paint (no flash).
const themeScript = `(function(){try{var m=localStorage.getItem("tavo-theme");var c=document.cookie.match(/(?:^|;\\s*)tavo_theme=([^;]+)/);var t=m||(c?c[1]:"system");var dark=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",dark);document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
