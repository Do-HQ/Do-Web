import type { Transition, Variants } from "motion/react";

/**
 * One motion vocabulary for the whole app.
 * Springs for anything that moves or resizes (it feels physical and never
 * "snaps"), short eases for fades. Reduced motion is handled globally by
 * <MotionConfig reducedMotion="user"> in the providers.
 */
export const spring: Transition = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 };
export const springSoft: Transition = { type: "spring", stiffness: 300, damping: 32, mass: 0.9 };
export const springLayout: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.8 };
export const easeOut = [0.2, 0.8, 0.2, 1] as const;
export const fade: Transition = { duration: 0.2, ease: easeOut };

/** Content entering the page: blocks, rows, cards. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: springSoft },
  exit: { opacity: 0, y: -4, transition: { duration: 0.14, ease: "easeIn" } },
};

/** Small things that appear in place: status icons, check marks, avatars. */
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 700, damping: 26 } },
  exit: { opacity: 0, scale: 0.8, transition: { duration: 0.1 } },
};

/** Panels sliding in from the right: chat, task peek. */
export const slideIn: Variants = {
  hidden: { opacity: 0, x: 24 },
  show: { opacity: 1, x: 0, transition: springSoft },
  exit: { opacity: 0, x: 16, transition: { duration: 0.16, ease: "easeIn" } },
};

/** Staggered lists. Children use `rise`. */
export const stagger = (delay = 0.035): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: delay } },
});
