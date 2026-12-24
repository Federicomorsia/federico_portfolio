'use client';

import { useEffect, useState, type CSSProperties } from 'react';

const DrawHint = () => {
  const [isHidden, setIsHidden] = useState(false);

  const firstBlockStyle = {
    '--hint-delay': '2.2s',
    '--hint-duration': '0.45s',
    '--hint-steps': '12',
  } as CSSProperties;

  const secondBlockStyle = {
    '--hint-delay': '3.5s',
    '--hint-duration': '0.45s',
    '--hint-steps': '12',
  } as CSSProperties;

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (typeof event.button === 'number' && event.button !== 0) {
        return;
      }

      setIsHidden(true);
    };

    window.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  if (isHidden) {
    return null;
  }

  return (
    <div
      className="draw-hint-delayed fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-small text-primary pointer-events-none"
      style={{ mixBlendMode: 'difference' }}
    >
      <span className="draw-hint-word" style={firstBlockStyle}>
        Getting bored?
      </span>
      <span className="draw-hint-word" style={secondBlockStyle}>
        Draw something
      </span>
    </div>
  );
};

export default DrawHint;
