import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from 'react';

interface TactileButtonProps {
  ariaLabel: string;
  pressed: boolean;
  onPress: () => void;
  onRelease: () => void;
  onHaptic?: () => void;
  className?: string;
  children: ReactNode;
  stopPropagation?: boolean;
  testId?: string;
}

/**
 * Multi-touch button primitive using PointerEvent + setPointerCapture.
 * Tracks individual pointerIds so multiple fingers can hold simultaneous buttons
 * without cancelling each other, and reliably releases on lostpointercapture.
 */
export function TactileButton({
  ariaLabel,
  pressed,
  onPress,
  onRelease,
  onHaptic,
  className = '',
  children,
  stopPropagation = false,
  testId,
}: TactileButtonProps) {
  const activePointersRef = useRef<Set<number>>(new Set());
  const keyboardHeldRef = useRef(false);
  const onReleaseRef = useRef(onRelease);
  onReleaseRef.current = onRelease;

  useEffect(() => {
    const pointers = activePointersRef.current;
    return () => {
      if (pointers.size > 0 || keyboardHeldRef.current) {
        pointers.clear();
        keyboardHeldRef.current = false;
        onReleaseRef.current();
      }
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (stopPropagation) e.stopPropagation();

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable (e.g. synthetic events)
      }

      const wasEmpty = activePointersRef.current.size === 0 && !keyboardHeldRef.current;
      activePointersRef.current.add(e.pointerId);

      if (wasEmpty) {
        onHaptic?.();
        onPress();
      }
    },
    [onHaptic, onPress, stopPropagation]
  );

  const releasePointer = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (stopPropagation) e.stopPropagation();
      if (!activePointersRef.current.delete(e.pointerId)) return;

      if (activePointersRef.current.size === 0 && !keyboardHeldRef.current) {
        onRelease();
      }
    },
    [onRelease, stopPropagation]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.repeat) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const wasIdle = activePointersRef.current.size === 0 && !keyboardHeldRef.current;
        keyboardHeldRef.current = true;
        if (wasIdle) {
          onHaptic?.();
          onPress();
        }
      }
    },
    [onHaptic, onPress]
  );

  const handleKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!keyboardHeldRef.current) return;
        keyboardHeldRef.current = false;
        if (activePointersRef.current.size === 0) {
          onRelease();
        }
      }
    },
    [onRelease]
  );

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      data-testid={testId}
      onPointerDown={handlePointerDown}
      onPointerUp={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={releasePointer}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-pad cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f0ff] ${className}`}
    >
      {children}
    </button>
  );
}
