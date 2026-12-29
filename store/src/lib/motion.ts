"use client";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

export { gsap, useGSAP, ScrollTrigger, SplitText };
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const weakDevice = () =>
  typeof navigator !== "undefined" &&
  ((navigator.hardwareConcurrency || 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3 ||
    (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true);
