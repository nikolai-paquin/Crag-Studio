import { describe, expect, it } from 'vitest';
import { defaults, normalise, validate } from '@crag/core';
import { codeSnippet, decodeRecipe, encodeRecipe, fromBase64Url, minimalRecipe, recipeFromHash, shareUrl, toBase64Url } from '../src/share';

const edited = () => {
  const r = defaults('boulder');
  r.seed = 42; r.name = 'Café boulder'; r.id = 'cafe-boulder';
  r.form.height = 9; r.surface.colour = '#336699';
  return r;
};

describe('minimalRecipe', () => {
  it('keeps only identity, seed and the values that differ from the defaults', () => {
    expect(minimalRecipe(edited())).toEqual({
      version: 1, id: 'cafe-boulder', name: 'Café boulder', kind: 'boulder', seed: 42,
      form: { height: 9 }, surface: { colour: '#336699' },
    });
  });
  it('leaves out layers when nothing changed', () => {
    expect(Object.keys(minimalRecipe(defaults('boulder'))).sort()).toEqual(['id', 'kind', 'name', 'seed', 'version']);
  });
  it('is a valid recipe that normalises back to the full one', () => {
    const min = minimalRecipe(edited());
    expect(validate(min)).toEqual([]);
    expect(normalise(min)).toEqual(normalise(edited()));
  });
});

describe('share encoding', () => {
  it('round-trips a recipe, including non-ASCII names', () => {
    expect(decodeRecipe(encodeRecipe(edited()))).toEqual(normalise(edited()));
  });
  it('uses only URL-safe characters', () => {
    expect(encodeRecipe(edited())).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(toBase64Url('ÿþ?>>')).not.toMatch(/[+/=]/);
    expect(fromBase64Url(toBase64Url('héllo ✓'))).toBe('héllo ✓');
  });
  it('reads a recipe from an address hash and refuses rubbish', () => {
    const url = shareUrl(edited(), 'https://x.test/studio/?rock=a#old');
    expect(url.startsWith('https://x.test/studio/?rock=a#r=')).toBe(true);
    expect(recipeFromHash(url.slice(url.indexOf('#')))).toEqual(normalise(edited()));
    expect(recipeFromHash('')).toBeNull();
    expect(recipeFromHash('#r=!!!')).toBeNull();
    expect(decodeRecipe(toBase64Url('{"kind":"boulder"}'))).toBeNull();
    expect(decodeRecipe(toBase64Url(JSON.stringify({ ...minimalRecipe(edited()), seed: -1 })))).toBeNull();
  });
});

describe('codeSnippet', () => {
  it('shows build and createRock with the minimal recipe', () => {
    const code = codeSnippet(edited());
    expect(code).toContain('build(recipe)');
    expect(code).toContain('createRock');
    expect(code).toContain('"height": 9');
  });
});
