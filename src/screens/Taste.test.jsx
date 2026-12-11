// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useCallback, useState } from 'react';
import Taste from './Taste.jsx';

afterEach(cleanup);

const movies = [
  { id: 'a', title: 'Film A', year: 2020, genres: ['Comedy'], themes: [], load: 0.2, intensity: 0.3 },
  { id: 'b', title: 'Film B', year: 2021, genres: ['Drama'], themes: [], load: 0.7, intensity: 0.6 },
];
const base = {
  v: 2, apps: ['Netflix'], shown: {}, mood: { load: 0.5, intensity: 0.5 }, lastVisit: null, lastChosen: null, onboarded: true,
  signals: [{ id: 'a', kind: 'loved', at: 1 }, { id: 'b', kind: 'liked', at: 1 }],
};

function Harness() {
  const [profile, setProfile] = useState(base);
  const update = useCallback((fn) => setProfile(fn), []);
  return <Taste catalog={{ movies, source: 'test' }} profile={profile} update={update} />;
}

describe('Taste', () => {
  it('Undo removes the row', () => {
    render(<Harness />);
    expect(screen.getByRole('heading', { name: 'Loved' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo Film A' }));
    expect(screen.queryByRole('button', { name: 'Undo Film A' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Loved' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Undo Film B' })).toBeTruthy();
  });
});
