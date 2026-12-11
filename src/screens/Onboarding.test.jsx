// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useCallback, useState } from 'react';
import mock from '../data/india_movies_mock.json';
import Onboarding from './Onboarding.jsx';

afterEach(cleanup);

const movies = mock.map((m) => ({ ...m, imdb_votes: m.imdb_votes ?? Number(m.id) }));
const base = { v: 2, apps: [], signals: [], shown: {}, mood: { load: 0.5, intensity: 0.5 }, lastVisit: null, lastChosen: null, onboarded: false };
let latest;

function Harness() {
  const [profile, setProfile] = useState(base);
  latest = profile;
  const update = useCallback((fn) => setProfile(fn), []);
  return <Onboarding catalog={{ movies, source: 'test' }} profile={profile} update={update} />;
}

describe('Onboarding', () => {
  it('3 favourites give 3 loved signals, "Haven’t seen" gives none, finishing onboards', () => {
    render(<Harness />);
    const cont = screen.getByRole('button', { name: 'Continue' });
    expect(cont.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Netflix' }));
    fireEvent.click(cont);
    expect(latest.apps).toEqual(['Netflix']);

    for (const t of ['RRR', 'Dangal', 'Queen']) fireEvent.click(screen.getByRole('button', { name: `Poster for ${t}` }));
    expect(screen.getByText('3 of 3 chosen')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(latest.signals.filter((s) => s.kind === 'loved')).toHaveLength(3);

    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Haven’t seen' }));
    expect(latest.signals).toHaveLength(3);
    expect(latest.onboarded).toBe(true);
  });
});
