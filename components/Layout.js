import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CommandPalette from "@/components/CommandPalette";

export default function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-neutral-950 text-white">
      <Navbar />
      <CommandPalette />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}