import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppLogo } from "@/components/AppLogo";

const SESSION_KEY = "tl_intro_white_v1";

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
    }, 950);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white text-[#101828]"
        >
          <div className="relative flex items-center justify-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: [0.5, 1.15, 1], opacity: [0, 0.7, 0.45] }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="absolute h-40 w-40 rounded-full bg-[#EDE9FE] blur-3xl"
            />
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10"
            >
              <AppLogo collapsed size={58} animateOnMount />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 text-center"
          >
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#101828]">
              Talent<span className="text-[#635BFF]">Lens</span> AI
            </h1>
            <div className="relative mx-auto mt-3 h-[2px] w-32 overflow-hidden rounded-full bg-[#EDE9FE]">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ duration: 0.7, delay: 0.15, ease: "easeInOut" }}
                className="h-full w-full bg-[#635BFF]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
