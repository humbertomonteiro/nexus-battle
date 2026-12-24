import React, { forwardRef } from "react";

// Deterministic stand-in for framer-motion in jsdom UI tests: renders
// the same DOM tree without animation timers or exit retention.
const motionComponent = (tag: string) =>
  forwardRef<HTMLElement, Record<string, unknown>>((props, ref) => {
    const rest = { ...props };
    for (const key of [
      "initial",
      "animate",
      "exit",
      "transition",
      "variants",
      "whileHover",
      "whileTap",
      "layout",
      "drag",
    ]) {
      delete rest[key];
    }
    return React.createElement(tag, { ...rest, ref });
  });

// eslint-disable-next-line react-refresh/only-export-components
export const motion = new Proxy(
  {},
  {
    get: (_target, property) =>
      typeof property === "string" ? motionComponent(property) : undefined,
  }
);

export function AnimatePresence({
  children,
}: {
  children?: React.ReactNode;
}) {
  return <>{children}</>;
}
