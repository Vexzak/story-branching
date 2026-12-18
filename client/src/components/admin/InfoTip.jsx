import { useId, useRef, useState } from 'react';

/** Small "i" button that shows an explanation on hover, focus or tap. */
export default function InfoTip({ text, label = 'Ano ito?' }) {
  const id = useId();
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  const show = () => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(280, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const below = rect.top < 140;
    setPos({ left, width, top: below ? rect.bottom + 8 : rect.top - 8, below });
  };
  const hide = () => setPos(null);

  return (
    <span className="info-tip">
      <button
        type="button"
        ref={ref}
        className="info-tip-btn"
        aria-label={label}
        aria-describedby={pos ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(event) => { event.stopPropagation(); pos ? hide() : show(); }}
        onKeyDown={(event) => { if (event.key === 'Escape') hide(); }}
      >i</button>
      {pos && (
        <span
          id={id}
          role="tooltip"
          className="info-tip-bubble"
          style={{ left: pos.left, top: pos.top, width: pos.width, transform: pos.below ? 'none' : 'translateY(-100%)' }}
        >{text}</span>
      )}
    </span>
  );
}
