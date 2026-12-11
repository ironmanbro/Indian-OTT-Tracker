import { useEffect, useState } from 'react';
import { useProfile } from './state/profile.js';
import { loadCatalog } from './state/catalog.js';
import Tonight from './screens/Tonight.jsx';
import Onboarding from './screens/Onboarding.jsx';
import Taste from './screens/Taste.jsx';
import Footer from './components/Footer.jsx';

const route = () => (window.location.hash === '#/taste' ? 'taste' : 'tonight');

export default function App() {
  const [profile, update] = useProfile();
  const [catalog, setCatalog] = useState(null);
  const [page, setPage] = useState(route);

  useEffect(() => {
    let live = true;
    loadCatalog().then((c) => live && setCatalog(c));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const on = () => setPage(route());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const props = { catalog, profile, update };
  let screen;
  if (!catalog) screen = <p className="status" role="status">Loading films</p>;
  else if (page === 'taste') screen = <Taste {...props} />;
  else screen = profile.onboarded ? <Tonight {...props} /> : <Onboarding {...props} />;

  return (
    <div className="page">
      <nav className="nav" aria-label="Main">
        <div className="brand">CineTerminal</div>
        <div className="nav-links">
          <a href="#/" aria-current={page === 'tonight' ? 'page' : undefined}>Tonight</a>
          <a href="#/taste" aria-current={page === 'taste' ? 'page' : undefined}>Your taste</a>
        </div>
      </nav>
      <main>
        {catalog?.source === 'fallback' && <p className="status" role="status">Showing sample films. The full catalogue could not load.</p>}
        {screen}
      </main>
      <Footer />
    </div>
  );
}
