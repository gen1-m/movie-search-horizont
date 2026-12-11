import Head from "next/head";
import PopularMovies from "@/components/PopularMovies";

export default function Home() {
  return (
    <>
      <Head>
        <title>Horizont Movies</title>
      </Head>
      <PopularMovies />
    </>
  );
}