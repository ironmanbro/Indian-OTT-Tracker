import { useEffect, useMemo, useState } from 'react';
import { useProfile } from './state/profile.js';
import { loadCatalog, loadShows } from './state/catalog.js';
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

  const [shows, setShows] = useState(null);
  const kind = profile.kind === 'shows' ? 'shows' : 'films';
  // rated or saved shows are needed on the films side too, for taste and the lists
  const needShows = kind === 'shows' || [...profile.signals.map((s) => s.id), ...(profile.saved || []), profile.lastChosen]
    .some((id) => id?.startsWith('tv-'));
  useEffect(() => {
    if (needShows && !shows) loadShows().then(setShows);
  }, [needShows, shows]);
  const library = useMemo(() => [...(catalog?.movies || []), ...(shows || [])], [catalog, shows]);
  let screen;
  if (!catalog) screen = <p className="status" role="status">Loading films</p>;
  else if (needShows && !shows) screen = <p className="status" role="status">Loading shows</p>;
  else if (page === 'taste') screen = <Taste catalog={{ ...catalog, movies: library }} profile={profile} update={update} />;
  else if (!profile.onboarded) screen = <Onboarding catalog={catalog} profile={profile} update={update} />;
  else screen = (
    <>
      <div className="kinds" role="group" aria-label="What to watch">
        {[['films', 'Films'], ['shows', 'Shows']].map(([k, label]) => (
          <button key={k} className="chip" aria-pressed={kind === k} onClick={() => update((p) => ({ ...p, kind: k }))}>{label}</button>
        ))}
      </div>
      {kind === 'shows' && !shows.length ? <p className="status" role="status">Shows are not ready yet. Try again after the next data update.</p>
        : <Tonight key={kind} kind={kind} library={library} catalog={{ movies: kind === 'shows' ? shows : catalog.movies }} profile={profile} update={update} />}
    </>
  );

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
