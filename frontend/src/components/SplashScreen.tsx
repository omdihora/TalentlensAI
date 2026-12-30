import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppLogo } from "@/components/AppLogo";

const SESSION_KEY = "tl_intro_played_v2";

export function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      const isHome = window.location.pathname === "/";
      return isHome && sessionStorage.getItem(SESSION_KEY) !== "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // ignore storage error
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#030303] text-[#F8FAFC]"
        >
          {/* Central glowing orb */}
          <div className="relative flex items-center justify-center">
            <motion.div
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 1.25, 1], opacity: [0, 0.45, 0.2] }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="absolute h-44 w-44 rounded-full bg-white/15 blur-3xl"
            />
            {/* Clean outer orbital ring (never overlaps logo or text) */}
            <motion.div
              initial={{ scale: 0.65, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.5, rotate: 360 }}
              transition={{ duration: 1.4, ease: "easeOut" }}
              className="absolute h-32 w-32 rounded-full border border-dashed border-white/20"
            />

            <motion.div
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10"
            >
              <AppLogo collapsed size={62} animateOnMount />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 text-center"
          >
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Talent<span className="text-gradient-brand">Lens</span> AI
            </h1>
            <div className="relative mx-auto mt-3 h-[2px] w-36 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ duration: 0.75, delay: 0.2, ease: "easeInOut" }}
                className="h-full w-full bg-gradient-to-r from-transparent via-white/80 to-transparent"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
