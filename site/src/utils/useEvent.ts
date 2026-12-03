import { RefObject, useEffect, useRef } from 'react';

export type EventListener<TEvent extends Event> = (event: TEvent) => void;

type EventFromType<EventType extends string> = EventType extends keyof GlobalEventHandlersEventMap
  ? GlobalEventHandlersEventMap[EventType]
  : Event;

type EventTargetLike<Target extends EventTarget> =
  Target | RefObject<Target | null> | null | undefined;

function resolveEventTarget<Target extends EventTarget>(
  target: EventTargetLike<Target>
): Target | null | undefined {
  if (target === null || target === undefined) return target;
  if (typeof (target as EventTarget).addEventListener === 'function') return target as Target;
  return (target as RefObject<Target | null>).current;
}

/**
 * Registers an event listener to the target.
 * A ref is read inside the effect, after React has attached the element.
 * Allows for non-passive listeners.
 */
export function useEvent<
  Target extends EventTarget,
  EventType extends keyof GlobalEventHandlersEventMap,
>(
  target: EventTargetLike<Target>,
  eventType: EventType,
  callback: EventListener<EventFromType<EventType>>,
  passive: boolean = true
) {
  const savedCallback = useRef<EventListener<EventFromType<EventType>>>(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    const resolved = resolveEventTarget(target);
    if (resolved === null || resolved === undefined) return undefined;
    const listener = (event: EventFromType<EventType>) => savedCallback.current(event);
    // @ts-expect-error Listener type should match the event type.
    resolved.addEventListener(eventType, listener, { passive });
    // @ts-expect-error Listener type should match the event type.
    return () => resolved.removeEventListener(eventType, listener);
  }, [eventType, passive, target]);
}
