import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PicturePlaceholder } from './picture-placeholder';

const html = (name: string) =>
  renderToStaticMarkup(<PicturePlaceholder name={name} className="size-10" />);

describe('picture placeholder', () => {
  it.each([
    ['Mug', 'M'],
    ['  Lantern', 'L'],
    ['كوب مرسوم', 'ك'],
    ['🎁 Gift', '🎁'],
    ['👨‍👩‍👧 Family', '👨‍👩‍👧'],
  ])('shows the first letter of %j as %j, whole', (name, first) => {
    expect(html(name)).toContain(`>${first}</div>`);
  });

  it('shows nothing for an empty name, and still has its size', () => {
    expect(html('  ')).toContain('></div>');
    expect(html('')).toContain('size-10');
  });

  it('is for looks only: no reader hears it, and it holds no other text', () => {
    const text = html('Mug');

    expect(text).toContain('aria-hidden="true"');
    expect(text).not.toContain('alt=');
    expect(text.replace(/<[^>]*>/g, '')).toBe('M');
  });
});
