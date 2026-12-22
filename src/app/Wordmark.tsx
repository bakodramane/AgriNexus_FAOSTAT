// The AgriNexus wordmark (D-148, UX-03): a mark drawn for this project beside the name as live text.
// The mark is an "A" (two strokes and a crossbar) on a rounded square in the brand colour. It is
// decorative (aria-hidden); the name is the text. It holds no FAOSTAT wording and none of the FAO or UN
// emblem motifs (no wreath, globe, wheat-ear circle, or laurel), and no FAO or UN blue.
export function Wordmark({ name }: { name: string }) {
  return (
    <span className="wordmark">
      <svg
        className="wordmark__mark"
        viewBox="0 0 24 24"
        width="28"
        height="28"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          className="wordmark__tile"
          x="1"
          y="1"
          width="22"
          height="22"
          rx="6"
        />
        <path
          className="wordmark__stroke"
          d="M6.5 18 12 6l5.5 12M8.9 13.4h6.2"
        />
      </svg>
      <span className="wordmark__name">{name}</span>
    </span>
  );
}
