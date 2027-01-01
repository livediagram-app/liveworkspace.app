import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Hero } from './Hero';

const html = renderToStaticMarkup(<Hero />);

describe('the hero', () => {
  it('leads into the editor as its own slot', () => {
    expect(html).toContain('href="/new?via=Home.Hero"');
  });

  it('says an account is needed', () => {
    expect(html).toContain('Free with an account');
  });

  it('holds one heading and one named picture', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/role="img"/g)).toHaveLength(1);
  });
});
