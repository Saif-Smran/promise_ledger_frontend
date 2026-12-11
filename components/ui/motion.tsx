"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type HTMLMotionProps,
  type Transition,
  type Variants,
} from "framer-motion";
import { cn } from "./cn";

export { AnimatePresence };

const DEFAULT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface PageTransitionProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
}

/**
 * Smooth page/section entrance wrapper that respects `prefers-reduced-motion`.
 */
export function PageTransition({
  children,
  className,
  ...props
}: PageTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: DEFAULT_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export interface FadeInProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  inView?: boolean;
}

/**
 * Subtle fade-and-rise reveal for cards, banners, and editorial blocks.
 */
export function FadeIn({
  children,
  className,
  delay = 0,
  duration = 0.28,
  y = 10,
  inView = false,
  ...props
}: FadeInProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  const transition: Transition = {
    duration,
    delay,
    ease: DEFAULT_EASE,
  };

  if (inView) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={transition}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={transition}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerListProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  staggerChildren?: number;
  delayChildren?: number;
}

/**
 * Coordinates staggered entrance animations across child `StaggerItem` elements.
 */
export function StaggerList({
  children,
  className,
  staggerChildren = 0.05,
  delayChildren = 0.02,
  ...props
}: StaggerListProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren,
        delayChildren,
      },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: DEFAULT_EASE },
  },
};

/**
 * Individual item inside a `StaggerList`.
 */
export function StaggerItem({
  children,
  className,
  ...props
}: StaggerItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div variants={itemVariants} className={className} {...props}>
      {children}
    </motion.div>
  );
}

export interface HoverLiftProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  liftY?: number;
  scale?: number;
}

/**
 * Tactile hover elevation micro-interaction for interactive ledger cards.
 */
export function HoverLift({
  children,
  className,
  liftY = -2,
  scale = 1.008,
  ...props
}: HoverLiftProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div className={className} {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      whileHover={{ y: liftY, scale }}
      whileTap={{ scale: 0.995 }}
      transition={{ duration: 0.16, ease: DEFAULT_EASE }}
      className={cn("will-change-transform", className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}
