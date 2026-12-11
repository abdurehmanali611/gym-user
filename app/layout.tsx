import { Suspense } from "react";
import type { Metadata } from "next";
import { Barlow_Condensed, Inter, Plus_Jakarta_Sans, Roboto } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
});
// The sidebar menu.
const menuFont = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-menu" });
// The gym's name in the top bar and sidebar header.
const gymNameFont = Roboto({ subsets: ["latin"], variable: "--font-gym-name" });

// The whole app is a client-rendered, token-authenticated console: nothing here can be
// prerendered per user, so navigations are allowed to wait for client data.
export const instant = false;

export const metadata: Metadata = {
  title: "AuraFit Staff",
  description: "Daily operations for gym staff: members, payments, door and reports.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full antialiased font-sans", inter.variable, barlow.variable, gymNameFont.variable, menuFont.variable)}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
          <TooltipProvider>
            <Suspense fallback={null}>
              <AuthProvider>{children}</AuthProvider>
            </Suspense>
            <Toaster position="top-right" richColors theme="dark" />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
