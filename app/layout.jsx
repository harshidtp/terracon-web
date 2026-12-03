import "./globals.css";

export const metadata = {
  title: "TERRACON Inventory",
  description: "TERRACON Inventory Management System",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
