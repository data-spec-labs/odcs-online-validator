import type { KeyboardEvent, PointerEvent } from 'react';

type ResizeHandleProps = {
  /** Called on drag with horizontal pixel delta from the drag start point. */
  onDragStart: () => number;
  onDrag: (startValue: number, deltaX: number) => void;
  onReset: () => void;
  onStep: (direction: -1 | 1) => void;
  label: string;
  className?: string;
};

export default function ResizeHandle({
  onDragStart,
  onDrag,
  onReset,
  onStep,
  label,
  className = '',
}: ResizeHandleProps) {
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startValue = onDragStart();
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent: globalThis.PointerEvent) => {
      onDrag(startValue, moveEvent.clientX - startX);
    };

    const onUp = () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onStep(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onStep(1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      onReset();
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      title="Drag to resize · Double-click to reset"
      onPointerDown={handlePointerDown}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
      className={`group relative cursor-col-resize select-none items-center justify-center w-3 shrink-0 focus:outline-none ${className}`}
    >
      <div className="w-1 h-12 rounded-full bg-slate-300 group-hover:bg-indigo-400 group-active:bg-indigo-600 group-focus-visible:bg-indigo-500 transition-colors" />
    </div>
  );
}
