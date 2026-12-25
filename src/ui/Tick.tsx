interface Props {
  checked: boolean;
  onChange: () => void;
  label: string;
}

/** A hand-drawn tick box. */
export function Tick({ checked, onChange, label }: Props) {
  return (
    <button type="button" className="tick" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path className="box" d="M5 6.5 C 11 5.5, 20 5.8, 26.5 6 C 27 12, 26.6 20, 26 26.4 C 19 27, 11 26.6, 5.6 26 C 5 20, 5.2 12, 5 6.5 Z" />
        <path className="mark" d="M9 16.5 C 11 18, 12.5 20, 14 22 C 17 16, 21 10.5, 27 5" />
      </svg>
    </button>
  );
}
