import { afterEach, describe, expect, it, vi } from 'vitest';
import { deepActive, escapeHtml, insertLink, rememberTarget, restoreTarget } from './insert-link';

const link = { url: 'https://www.livediagram.app/d/abc123', title: 'Checkout <Flow> & "more"' };

afterEach(() => {
  document.body.innerHTML = '';
  // jsdom has no execCommand; some tests lend it one.
  Reflect.deleteProperty(document, 'execCommand');
});

describe('rememberTarget', () => {
  it('remembers a text field and its selection', () => {
    document.body.innerHTML = '<input id="f" value="The agreed flow is in ">';
    const input = document.getElementById('f') as HTMLInputElement;
    input.focus();
    input.setSelectionRange(4, 10);
    expect(rememberTarget()).toEqual({ kind: 'field', el: input, start: 4, end: 10 });
  });

  it('takes textareas and search and url fields, but not passwords, numbers or read-only fields', () => {
    for (const html of [
      '<textarea id="f"></textarea>',
      '<input id="f" type="search">',
      '<input id="f" type="url">',
    ]) {
      document.body.innerHTML = html;
      (document.getElementById('f') as HTMLElement).focus();
      expect(rememberTarget()?.kind).toBe('field');
    }
    for (const html of [
      '<input id="f" type="password">',
      '<input id="f" type="number">',
      '<input id="f" readonly>',
      '<button id="f">x</button>',
    ]) {
      document.body.innerHTML = html;
      (document.getElementById('f') as HTMLElement).focus();
      expect(rememberTarget()).toBeNull();
    }
  });

  it('remembers a rich editor with its caret range, and nothing when focus is on the page', () => {
    document.body.innerHTML = '<div id="e" contenteditable="true"><p>Hello there</p></div>';
    const editor = document.getElementById('e') as HTMLElement;
    editor.focus();
    const range = document.createRange();
    range.setStart(editor.querySelector('p')?.firstChild as Text, 5);
    range.collapse(true);
    document.getSelection()?.removeAllRanges();
    document.getSelection()?.addRange(range);
    const target = rememberTarget();
    expect(target?.kind).toBe('rich');
    expect(target?.kind === 'rich' && target.range?.startOffset).toBe(5);
    editor.blur();
    expect(rememberTarget()).toBeNull();
  });

  it('looks through open shadow roots for the focused field', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const input = document.createElement('input');
    root.append(input);
    input.focus();
    expect(deepActive()).toBe(input);
    expect(rememberTarget()?.el).toBe(input);
  });
});

describe('insertLink into a text field', () => {
  it('puts the URL at the caret, replacing what was selected, and tells the page', () => {
    document.body.innerHTML = '<textarea id="f">See HERE for more</textarea>';
    const field = document.getElementById('f') as HTMLTextAreaElement;
    const onInput = vi.fn();
    field.addEventListener('input', onInput);
    const target = { kind: 'field' as const, el: field, start: 4, end: 8 };
    field.blur();
    expect(insertLink(target, link)).toBe(true);
    expect(field.value).toBe(`See ${link.url} for more`);
    expect(document.activeElement).toBe(field);
    expect(field.selectionStart).toBe(4 + link.url.length);
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  it('uses the browser editing command when there is one, so the page Undo takes it back', () => {
    document.body.innerHTML = '<input id="f" value="ab">';
    const field = document.getElementById('f') as HTMLInputElement;
    const exec = vi.fn((_: string, __: boolean, value: string) => {
      field.setRangeText(value, field.selectionStart ?? 0, field.selectionEnd ?? 0, 'end');
      return true;
    });
    Object.assign(document, { execCommand: exec });
    expect(insertLink({ kind: 'field', el: field, start: 1, end: 1 }, link)).toBe(true);
    expect(exec).toHaveBeenCalledWith('insertText', false, link.url);
    expect(field.value).toBe(`a${link.url}b`);
  });

  it('falls back when the command reports success but changed nothing', () => {
    document.body.innerHTML = '<input id="f" value="ab">';
    const field = document.getElementById('f') as HTMLInputElement;
    Object.assign(document, { execCommand: vi.fn(() => true) });
    insertLink({ kind: 'field', el: field, start: 2, end: 2 }, link);
    expect(field.value).toBe(`ab${link.url}`);
  });

  it('does nothing for a field that has left the page', () => {
    const field = document.createElement('input');
    expect(insertLink({ kind: 'field', el: field, start: 0, end: 0 }, link)).toBe(false);
  });
});

describe('insertLink into a rich editor', () => {
  const editor = () => {
    document.body.innerHTML = '<div id="e" contenteditable="true"><p>The flow is in </p></div>';
    const el = document.getElementById('e') as HTMLElement;
    const text = el.querySelector('p')?.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, text.length);
    range.collapse(true);
    return { el, range };
  };

  it('puts a link titled with the item at the caret, caret after it', () => {
    const { el, range } = editor();
    const onInput = vi.fn();
    el.addEventListener('input', onInput);
    expect(insertLink({ kind: 'rich', el, range }, link)).toBe(true);
    const a = el.querySelector('a') as HTMLAnchorElement;
    expect(a.href).toBe(link.url);
    expect(a.textContent).toBe(link.title);
    expect(el.querySelector('p')?.textContent).toBe(`The flow is in ${link.title}`);
    const sel = document.getSelection();
    expect(sel?.anchorNode).toBe(a.parentNode);
    expect(onInput).toHaveBeenCalled();
  });

  it('sends escaped HTML through the editing command when there is one', () => {
    const { el, range } = editor();
    const exec = vi.fn((_: string, __: boolean, html: string) => {
      (el.querySelector('p') as HTMLElement).insertAdjacentHTML('beforeend', html);
      return true;
    });
    Object.assign(document, { execCommand: exec });
    insertLink({ kind: 'rich', el, range }, link);
    expect(exec).toHaveBeenCalledWith(
      'insertHTML',
      false,
      `<a href="${link.url}">Checkout &lt;Flow&gt; &amp; &quot;more&quot;</a>`,
    );
    expect(el.querySelectorAll('a')).toHaveLength(1);
  });

  it('goes at the end when the caret was lost, and uses the URL when the item has no name', () => {
    const { el } = editor();
    insertLink({ kind: 'rich', el, range: null }, { url: link.url, title: '' });
    expect(el.lastChild?.textContent).toBe(link.url);
  });
});

describe('restoreTarget and escapeHtml', () => {
  it('puts focus and the selection back', () => {
    document.body.innerHTML = '<input id="f" value="hello world"><button id="b">b</button>';
    const field = document.getElementById('f') as HTMLInputElement;
    (document.getElementById('b') as HTMLElement).focus();
    restoreTarget({ kind: 'field', el: field, start: 6, end: 11 });
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([6, 11]);
  });

  it('escapes every character that could break out of an attribute or tag', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;',
    );
  });
});
