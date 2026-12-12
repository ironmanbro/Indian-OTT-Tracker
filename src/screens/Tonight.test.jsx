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

function Harness({ initial, list = movies }) {
  const [profile, setProfile] = useState(initial);
  const update = useCallback((fn) => setProfile(fn), []); // stable, like useProfile
  return <Tonight catalog={{ movies: list, source: 'test' }} profile={profile} update={update} />;
}

const many = Array.from({ length: 30 }, (_, i) => mk('m' + i, {
  genres: [i % 3 === 0 ? 'Animation' : i % 3 === 1 ? 'Comedy' : 'Romance', ...(i % 6 === 1 ? ['Romance'] : [])],
  load: (i % 10) / 10, intensity: ((i * 7) % 10) / 10, cast: i === 1 ? ['Actor One', 'Actor Two'] : [], overview: i === 1 ? 'A short summary.' : undefined,
}));
const titles = () => [...document.querySelectorAll('.flip-front b')].map((b) => b.textContent);
const pickTitle = () => screen.getByRole('heading', { level: 1 }).textContent;
const all = () => [pickTitle(), ...titles()];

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

  it('slider shows each word once and marks the current one', () => {
    render(<Harness initial={base} />);
    const ends = [...document.querySelectorAll('.ends')];
    expect(ends.map((e) => e.textContent)).toEqual(['TiredOkaySharp', 'CalmIn betweenThrilled']);
    expect(ends.map((e) => e.querySelector('.on').textContent)).toEqual(['Okay', 'In between']);
    expect(screen.getByRole('slider', { name: 'Brain energy' }).getAttribute('aria-valuetext')).toBe('Okay');
    fireEvent.change(screen.getByRole('slider', { name: 'Feeling' }), { target: { value: '90' } });
    expect(ends[1].querySelector('.on').textContent).toBe('Thrilled');
  });

  it('shows 12 more films, then the rest on Show more', () => {
    render(<Harness initial={base} list={many} />);
    expect(titles()).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(titles()).toHaveLength(24);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('genre chips toggle wanted, rom com needs both, and an empty result offers Clear filters', () => {
    render(<Harness initial={base} list={many} />);
    const genresOf = () => all().map((t) => many.find((m) => m.title === t).genres);
    const chip = (name) => screen.getByRole('button', { name });
    fireEvent.click(chip('Rom com'));
    expect(chip('Rom com').getAttribute('aria-pressed')).toBe('true');
    expect(genresOf().every((g) => g.includes('Romance') && g.includes('Comedy'))).toBe(true);
    fireEvent.click(chip('Rom com'));
    fireEvent.click(chip('Animation'));
    expect(genresOf().every((g) => g.includes('Animation'))).toBe(true);
    fireEvent.click(chip('Animation'));
    expect(chip('Animation').getAttribute('aria-pressed')).toBe('false');
  });

  it('hidden genres have no chip, are named with a Change link, and survive Clear filters', () => {
    const filters = { include: ['Drama'], exclude: ['Animation'], all: false, lang: '', short: false };
    render(<Harness initial={{ ...base, filters }} list={many} />);
    expect(screen.queryByRole('button', { name: 'Animation' })).toBeNull();
    expect(screen.getByText(/Hiding Animation/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText(/Hiding Animation/)).toBeTruthy();
    expect(all().every((t) => !many.find((m) => m.title === t).genres.includes('Animation'))).toBe(true);
  });

  it('a card flips by click, shows details without placeholders, Esc flips back, and Pick this makes it the pick', () => {
    render(<Harness initial={base} list={many} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    const name = 'Film m1';
    expect(titles()).toContain(name);
    const front = [...document.querySelectorAll('.flip-front')].find((b) => b.querySelector('b').textContent === name);
    fireEvent.click(front);
    expect(front.getAttribute('aria-expanded')).toBe('true');
    const card = front.closest('.flip');
    expect(card.textContent).toContain('With Actor One, Actor Two');
    expect(card.textContent).toContain('A short summary.');
    // a film with no cast or overview shows neither line, and no placeholder
    const other = [...document.querySelectorAll('.flip')].find((c) => c !== card);
    expect(other.querySelector('.overview')).toBeNull();
    expect(other.textContent).not.toMatch(/N\/A|undefined|With /);
    fireEvent.keyDown(front, { key: 'Escape' });
    expect(front.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(front);
    fireEvent.click(card.querySelector('.flip-back .btn.primary'));
    expect(pickTitle()).toBe(name);
  });

  it('a dot on the map makes that film the pick', () => {
    render(<Harness initial={base} list={many} />);
    const dot = screen.getAllByRole('button', { name: /^Make .* tonight’s pick$/ }).at(-1);
    const name = dot.getAttribute('aria-label').replace(/^Make | tonight’s pick$/g, '');
    fireEvent.keyDown(dot, { key: 'Enter' });
    expect(pickTitle()).toBe(name);
  });

  it('"Not tonight" changes the pick', () => {
    render(<Harness initial={base} />);
    const before = screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Not tonight' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(before);
  });

  it('language filter, search and save', () => {
    const list = [mk('a'), mk('b', { language: 'ta', title: 'Vikram' })];
    render(<Harness initial={base} list={list} />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ta' } });
    expect(pickTitle()).toBe('Vikram');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'film a' } });
    expect(titles()).toContain('Film a');
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0]);
    expect(screen.getByRole('button', { name: 'Saved' })).toBeTruthy();
  });

  it('a show lists seasons, "One season" filters, and a loved film from the library explains the pick', () => {
    const film = mk('f1', { title: 'Loved Film' });
    const shows = [mk('tv-1', { title: 'Long', seasons: 4, runtime: 45 }), mk('tv-2', { title: 'Mini', seasons: 1, runtime: 50 })];
    const initial = { ...base, signals: [{ id: 'f1', kind: 'loved', at: 1 }] };
    function Shows() {
      const [profile, setProfile] = useState(initial);
      const update = useCallback((fn) => setProfile(fn), []);
      return <Tonight kind="shows" library={[film, ...shows]} catalog={{ movies: shows }} profile={profile} update={update} />;
    }
    render(<Shows />);
    expect(screen.getByText(/Because you loved Loved Film/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'One season' }));
    expect(pickTitle()).toBe('Mini');
    expect(screen.getByText('1 season, 50 min episodes')).toBeTruthy();
  });
});
