import "@/styles/globals.css";
import Layout from "@/components/Layout";
import { FavoritesProvider } from "@/context/FavoritesContext";

export default function App({ Component, pageProps }) {
  return (
    <FavoritesProvider>
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </FavoritesProvider>
  );
}