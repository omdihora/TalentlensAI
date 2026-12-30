import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function ParticleOrb() {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color("#967BFF");
    const c2 = new THREE.Color("#22D3EE");

    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.65 + (Math.random() - 0.5) * 0.25;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const mix = c1.clone().lerp(c2, Math.sin(phi) * 0.5 + 0.5);
      col[i * 3] = mix.r;
      col[i * 3 + 1] = mix.g;
      col[i * 3 + 2] = mix.b;
    }
    return { positions: pos, colors: col };
  }, []);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const t = state.clock.getElapsedTime();
    pointsRef.current.rotation.y += delta * 0.16;
    pointsRef.current.rotation.x = THREE.MathUtils.lerp(
      pointsRef.current.rotation.x,
      -state.pointer.y * 0.35 + Math.sin(t * 0.4) * 0.1,
      delta * 2
    );
    const s = 1 + Math.sin(t * 1.4) * 0.03;
    pointsRef.current.scale.set(s, s, s);
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={420} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={420} array={colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.048} vertexColors transparent opacity={0.9} sizeAttenuation />
    </points>
  );
}

export function IntelligentOrb3D() {
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setSupported(Boolean(c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch {
      setSupported(false);
    }
  }, []);

  if (!supported) {
    return (
      <div className="mx-auto h-56 w-56 rounded-full bg-gradient-to-br from-[#7657FF]/40 via-[#967BFF]/25 to-[#22D3EE]/35 blur-2xl animate-pulse" />
    );
  }

  return (
    <div className="h-[340px] w-full max-w-[380px] mx-auto">
      <Canvas camera={{ position: [0, 0, 4.4], fov: 45 }} dpr={[1, 1.5]} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.8} />
        <ParticleOrb />
      </Canvas>
    </div>
  );
}
