// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useCallback, useState } from 'react';
import Tonight from './Tonight.jsx';

afterEach(cleanup);

const mk = (id, o = {}) => ({
  id, title: `Film ${id}`, genres: ['Drama'], themes: [], director: null, cast: [], language: 'hi', runtime: 125, year: 2020,
  platforms: { flatrate: ['Netflix'], free: [] }, imdb_rating: 7, imdb_votes: 10000, load: 0.5, intensity: 0.5, ...o,
});
const movies = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => mk(id));
const base = { v: 2, apps: ['Netflix'], signals: [], shown: {}, mood: { load: 0.5, intensity: 0.5 }, lastVisit: null, lastChosen: null, onboarded: true };

function Harness({ initial }) {
  const [profile, setProfile] = useState(initial);
  const update = useCallback((fn) => setProfile(fn), []); // stable, like useProfile
  return <Tonight catalog={{ movies, source: 'test' }} profile={profile} update={update} />;
}

describe('Tonight', () => {
  it('shows the empty state when every film is seen', () => {
    const signals = movies.map((m) => ({ id: m.id, kind: 'liked', at: 1 }));
    render(<Harness initial={{ ...base, signals }} />);
    expect(screen.getByText('Nothing on your apps fits this mood yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Include other apps' })).toBeTruthy();
  });

  it('with other apps included and still nothing, suggests the sliders', () => {
    const signals = movies.map((m) => ({ id: m.id, kind: 'liked', at: 1 }));
    render(<Harness initial={{ ...base, signals }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Include other apps' }));
    expect(screen.getByText('Nothing fits this mood yet. Try moving the sliders.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Include other apps' })).toBeNull();
  });

  it('"Not tonight" changes the pick', () => {
    render(<Harness initial={base} />);
    const before = screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Not tonight' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(before);
  });
});
