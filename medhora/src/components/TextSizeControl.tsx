import { useEffect, useState } from 'react';
import { TEXT_SIZE_OPTIONS, applyTextSize, readStoredTextSize, storeTextSize, type TextSizeId } from '../lib/textSize';
import '../styles/study-comfort.css';

type Props = {
  className?: string;
};

/**
 * Three sizes, chosen by the student or the parent and remembered on this device.
 * The choice is announced so a screen reader user hears the change.
 */
export default function TextSizeControl({ className }: Props) {
  const [size, setSize] = useState<TextSizeId>(() => readStoredTextSize());
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    applyTextSize(size);
  }, [size]);

  function choose(next: TextSizeId) {
    const option = TEXT_SIZE_OPTIONS.find((item) => item.id === next);
    setSize(next);
    storeTextSize(next);
    applyTextSize(next);
    setAnnouncement(`${option?.label ?? next} on`);
  }

  return (
    <div className={className ? `mh-textsize ${className}` : 'mh-textsize'} role="group" aria-label="Text size">
      <span className="mh-textsize-caption" aria-hidden="true">Text size</span>
      {TEXT_SIZE_OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-label={option.label}
          aria-pressed={size === option.id}
          onClick={() => choose(option.id)}
        >
          {option.short}
        </button>
      ))}
      <span className="sr-only" aria-live="polite">{announcement}</span>
    </div>
  );
}
