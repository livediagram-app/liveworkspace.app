// Copy Link: the async clipboard where the page allows it, else the old copy command on a scratch field.
export async function copyText(text: string, doc: Document = document): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = doc.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    doc.body.append(field);
    field.select();
    const ok = (() => {
      try {
        return typeof doc.execCommand === 'function' && doc.execCommand('copy');
      } catch {
        return false;
      }
    })();
    field.remove();
    return ok;
  }
}
