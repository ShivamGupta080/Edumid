import EdumIdSplash from "@/components/EdumIdSplash";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#02082C", margin: 0 }}>
        <EdumIdSplash />
        {children}
      </body>
    </html>
  );
}
