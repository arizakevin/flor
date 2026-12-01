import { Providers } from "@/lib/providers";
import { Toaster } from "@/components/ui/toaster";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="min-h-screen bg-background">{children}</div>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
