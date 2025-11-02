import "./globals.css";
export const metadata = { title: "Firefly Video Generator", description: "Bulk video generation using Adobe Firefly API Key" };
export default function RootLayout({ children }) {
  return (<html lang="en"><body className="min-h-screen"><div className="max-w-5xl mx-auto p-6">{children}</div></body></html>);
}
