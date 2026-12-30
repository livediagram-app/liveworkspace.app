import { LinkedText as SharedLinkedText } from '@liveworkspace/ui/linked-text';

// Plain text with its line breaks kept and its web addresses made into links (docs/specs/030-forms/forms.md "The form
// card": a form's description), in the form's colour. The links are every app's
// (liveworkspace/docs/specs/022-interface-design/linked-text.md); a public form's pass nothing to a search engine.
export function LinkedText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <p className={`whitespace-pre-line break-words ${className}`}>
      <SharedLinkedText
        text={text}
        linkClassName="text-[var(--form-accent)]"
        rel="noopener noreferrer nofollow"
      />
    </p>
  );
}
