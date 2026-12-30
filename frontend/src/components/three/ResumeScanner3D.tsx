import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Html, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { motion } from "framer-motion";
import { ScoreRing } from "@/components/ui/primitives";

const SKILL_TAGS = [
  { label: "Python", pos: [-1.95, 1.15, 0.55] as [number, number, number], color: "#7657FF" },
  { label: "Machine Learning", pos: [1.95, 1.15, 0.45] as [number, number, number], color: "#22D3EE" },
  { label: "React", pos: [-2.0, 0.15, 0.75] as [number, number, number], color: "#22D3EE" },
  { label: "Django", pos: [2.0, 0.15, 0.65] as [number, number, number], color: "#967BFF" },
  { label: "SQL", pos: [-1.9, -0.85, 0.5] as [number, number, number], color: "#10B981" },
  { label: "TensorFlow", pos: [1.95, -0.8, 0.55] as [number, number, number], color: "#7657FF" },
  { label: "NLP", pos: [-1.25, -1.75, 0.7] as [number, number, number], color: "#22D3EE" },
  { label: "Data Science", pos: [0.35, -1.85, 0.65] as [number, number, number], color: "#967BFF" },
];

const RESUME_LINES = [
  { y: 1.25, w: 1.1, h: 0.14, c: "#967BFF" },
  { y: 1.02, w: 1.75, h: 0.06, c: "#94A3B8" },
  { y: 0.72, w: 0.75, h: 0.09, c: "#22D3EE" },
  { y: 0.52, w: 2.0, h: 0.055, c: "#CBD5E1" },
  { y: 0.36, w: 1.85, h: 0.055, c: "#CBD5E1" },
  { y: 0.2, w: 1.6, h: 0.055, c: "#CBD5E1" },
  { y: -0.1, w: 0.85, h: 0.09, c: "#22D3EE" },
  { y: -0.32, w: 1.95, h: 0.055, c: "#CBD5E1" },
  { y: -0.48, w: 1.7, h: 0.055, c: "#CBD5E1" },
  { y: -0.64, w: 1.9, h: 0.055, c: "#CBD5E1" },
  { y: -0.94, w: 0.9, h: 0.09, c: "#967BFF" },
  { y: -1.16, w: 1.55, h: 0.055, c: "#CBD5E1" },
  { y: -1.32, w: 1.35, h: 0.055, c: "#CBD5E1" },
];

function ResumeScene({ dark }: { dark: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const particlePositions = useMemo(() => {
    const arr = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 6.5;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 4.6;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      const targetY = state.pointer.x * 0.28;
      const targetX = -state.pointer.y * 0.18;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY + Math.sin(t * 0.4) * 0.08, delta * 3);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, delta * 3);
    }
    const scanY = Math.sin(t * 1.15) * 1.55;
    if (beamRef.current) beamRef.current.position.y = scanY;
    if (glowRef.current) glowRef.current.position.y = scanY;
    if (particlesRef.current) {
      particlesRef.current.rotation.y = t * 0.04;
    }
  });

  return (
    <>
      <ambientLight intensity={dark ? 0.65 : 1.05} />
      <directionalLight position={[4, 5, 5]} intensity={1.3} color="#ffffff" />
      <pointLight position={[-3, 2, 3]} intensity={1.2} color="#7657FF" />
      <pointLight position={[3, -2, 3]} intensity={1.1} color="#22D3EE" />

      {/* Neural ambient particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={90}
            array={particlePositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial size={0.045} color={dark ? "#22D3EE" : "#7657FF"} transparent opacity={0.65} sizeAttenuation />
      </points>

      <Float speed={1.8} rotationIntensity={0.08} floatIntensity={0.28}>
        <group ref={groupRef}>
          {/* Glass Resume Sheet */}
          <RoundedBox args={[2.75, 3.65, 0.08]} radius={0.12} smoothness={4}>
            <meshPhysicalMaterial
              color={dark ? "#171926" : "#ffffff"}
              transparent
              opacity={dark ? 0.78 : 0.88}
              roughness={0.18}
              metalness={0.12}
              transmission={0.25}
              thickness={0.4}
            />
          </RoundedBox>

          {/* Subtle glowing outer border frame */}
          <mesh position={[0, 0, -0.05]}>
            <planeGeometry args={[2.86, 3.76]} />
            <meshBasicMaterial color="#7657FF" transparent opacity={0.2} />
          </mesh>

          {/* Avatar circle */}
          <mesh position={[-0.95, 1.25, 0.055]}>
            <circleGeometry args={[0.22, 32]} />
            <meshStandardMaterial color="#7657FF" emissive="#7657FF" emissiveIntensity={0.35} />
          </mesh>

          {/* Resume lines */}
          {RESUME_LINES.map((line, i) => (
            <mesh key={i} position={[-1.08 + line.w / 2 + (i < 2 ? 0.35 : 0), line.y, 0.055]}>
              <planeGeometry args={[i < 2 ? line.w * 0.85 : line.w, line.h]} />
              <meshStandardMaterial
                color={line.c}
                emissive={line.c}
                emissiveIntensity={i === 0 || i === 2 || i === 6 ? 0.4 : 0.12}
                transparent
                opacity={dark ? 0.88 : 0.78}
              />
            </mesh>
          ))}

          {/* Animated Scanning Beam */}
          <mesh ref={beamRef} position={[0, 0, 0.085]}>
            <planeGeometry args={[2.82, 0.045]} />
            <meshBasicMaterial color="#22D3EE" transparent opacity={0.95} />
          </mesh>
          <mesh ref={glowRef} position={[0, 0, 0.075]}>
            <planeGeometry args={[2.82, 0.48]} />
            <meshBasicMaterial color="#7657FF" transparent opacity={0.22} />
          </mesh>

          {/* Floating extracted skill tags */}
          {SKILL_TAGS.map((tag, idx) => (
            <Html key={tag.label} position={tag.pos} center distanceFactor={6.2}>
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.25 + idx * 0.07, duration: 0.45 }}
                className="pointer-events-none whitespace-nowrap rounded-full border border-white/20 bg-[#0E101A]/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-white shadow-lg backdrop-blur-md"
                style={{ boxShadow: `0 0 18px ${tag.color}40` }}
              >
                <span
                  className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
                  style={{ backgroundColor: tag.color }}
                />
                {tag.label}
              </motion.div>
            </Html>
          ))}
        </group>
      </Float>
    </>
  );
}

/** Lightweight SVG fallback for mobile or unsupported WebGL */
function FallbackScanner({ dark }: { dark: boolean }) {
  return (
    <div className="relative mx-auto flex h-[380px] w-full max-w-[340px] items-center justify-center">
      <div className={`glass-surface relative h-[320px] w-[240px] overflow-hidden rounded-3xl p-5 ${dark ? "text-white" : ""}`}>
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#7657FF] to-[#22D3EE]" />
          <div className="space-y-1.5 flex-1">
            <div className="h-2.5 w-24 rounded bg-[#7657FF]/60" />
            <div className="h-2 w-16 rounded bg-muted-foreground/30" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          {[95, 80, 90, 70, 88, 60, 82].map((w, i) => (
            <div key={i} className="h-2 rounded bg-muted-foreground/20" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {["Python", "ML", "React", "Django", "SQL", "NLP"].map((s) => (
            <span key={s} className="rounded-full bg-[#7657FF]/15 px-2 py-0.5 font-mono text-[10px] font-medium text-[#7657FF] dark:text-[#22D3EE]">
              {s}
            </span>
          ))}
        </div>
        <div className="absolute left-0 right-0 h-0.5 bg-[#22D3EE] shadow-[0_0_16px_4px_rgba(34,211,238,0.65)] animate-scan" />
      </div>
      <div className="glass-surface absolute -bottom-1 right-2 flex items-center gap-2 rounded-2xl px-3 py-2 shadow-xl">
        <ScoreRing score={92} size={46} strokeWidth={4} />
        <div className="text-[10px]">
          <div className="font-bold">92% Match</div>
          <div className="text-muted-foreground">Demo Preview</div>
        </div>
      </div>
    </div>
  );
}

export function ResumeScanner3D({ dark }: { dark: boolean }) {
  const [canWebGL, setCanWebGL] = useState(false);

  useEffect(() => {
    try {
      const isMobile = window.innerWidth < 768;
      if (isMobile) {
        setCanWebGL(false);
        return;
      }
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setCanWebGL(Boolean(gl));
    } catch {
      setCanWebGL(false);
    }
  }, []);

  if (!canWebGL) return <FallbackScanner dark={dark} />;

  return (
    <div className="relative h-[490px] w-full">
      <Canvas
        camera={{ position: [0, 0, 7.1], fov: 40 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <ResumeScene dark={dark} />
      </Canvas>

      {/* Floating 92% Match Demo Badge */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        className="glass-surface pointer-events-none absolute -bottom-2 right-2 flex items-center gap-3 rounded-2xl px-4 py-2.5 shadow-xl"
      >
        <ScoreRing score={92} size={50} strokeWidth={5} />
        <div>
          <p className="font-display text-xs font-bold">Illustrative Match</p>
          <p className="font-mono text-[10px] text-muted-foreground">Synthetic Demo · 92%</p>
        </div>
      </motion.div>
    </div>
  );
}
