import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import VideoHero from '../features/home/VideoHero';

export default function App() {
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <Header />
      <main id="contenido"><VideoHero /></main>
      <Footer />
    </>
  );
}
