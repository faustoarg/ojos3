import { useState, useCallback, useEffect } from "react";

const STRUCTURES = {
  PPRF_L: { label: "PPRF izq.", side: "left", level: "pons", x: 25, y: 72 },
  PPRF_R: { label: "PPRF der.", side: "right", level: "pons", x: 75, y: 72 },
  VI_L: { label: "VI izq.", side: "left", level: "pons", x: 25, y: 52 },
  VI_R: { label: "VI der.", side: "right", level: "pons", x: 75, y: 52 },
  FLM_L: { label: "FLM izq.", side: "left", level: "mid", x: 42, y: 38 },
  FLM_R: { label: "FLM der.", side: "right", level: "mid", x: 58, y: 38 },
  III_L: { label: "III izq.", side: "left", level: "midbrain", x: 28, y: 20 },
  III_R: { label: "III der.", side: "right", level: "midbrain", x: 72, y: 20 },
};

// Circuit paths: each path is a series of segments between structures
// Right gaze circuit: PPRF_R → VI_R → (cross) → FLM_L → III_L
// Left gaze circuit:  PPRF_L → VI_L → (cross) → FLM_R → III_R
const CIRCUITS = {
  right: [
    { from: "PPRF_R", to: "VI_R", type: "ipsi" },
    { from: "VI_R", to: "FLM_L", type: "cross" },
    { from: "FLM_L", to: "III_L", type: "ascend" },
  ],
  left: [
    { from: "PPRF_L", to: "VI_L", type: "ipsi" },
    { from: "VI_L", to: "FLM_R", type: "cross" },
    { from: "FLM_R", to: "III_R", type: "ascend" },
  ],
  // VI direct output to ipsilateral eye (abduction)
  right_abd: { from: "VI_R", label: "→ recto lateral der." },
  left_abd: { from: "VI_L", label: "→ recto lateral izq." },
};

function computeEyeState(command, lesions) {
  const blocked = (s) => lesions.has(s);
  let leftEye = "center";
  let rightEye = "center";
  let leftNystagmus = false;
  let rightNystagmus = false;
  let explanation = "";
  let activePath = [];
  let blockedPath = [];

  if (command === "look_right") {
    const pprf = !blocked("PPRF_R");
    const vi = !blocked("VI_R");
    const flm = !blocked("FLM_L");
    const iii = !blocked("III_L");
    if (!pprf) {
      explanation = "PPRF derecha lesionada: no se genera la orden de mirar a la derecha. Parálisis de mirada conjugada. El VOR podría vencer esta parálisis.";
      blockedPath = ["PPRF_R"];
    } else if (!vi) {
      explanation = "VI derecho lesionado: el ojo derecho no puede abducir y no se genera señal para cruzar al FLM.";
      activePath = ["PPRF_R"];
      blockedPath = ["VI_R"];
    } else if (!flm) {
      rightEye = "abducted"; rightNystagmus = true;
      explanation = "FLM izquierdo lesionado → OIN: el ojo derecho abduce con nistagmo (ley de Hering). El ojo izquierdo no aduce porque la señal no llega al III izq.";
      activePath = ["PPRF_R", "VI_R"];
      blockedPath = ["FLM_L"];
    } else if (!iii) {
      rightEye = "abducted";
      explanation = "III izquierdo lesionado: la señal llega por el FLM pero el núcleo no puede ejecutarla. El ojo derecho abduce normalmente.";
      activePath = ["PPRF_R", "VI_R", "FLM_L"];
      blockedPath = ["III_L"];
    } else {
      rightEye = "abducted"; leftEye = "adducted";
      explanation = "Circuito intacto: PPRF der. → VI der. (ojo derecho abduce) → cruza al FLM izq. → III izq. (ojo izquierdo aduce). Mirada conjugada normal a la derecha.";
      activePath = ["PPRF_R", "VI_R", "FLM_L", "III_L"];
    }
  }

  if (command === "look_left") {
    const pprf = !blocked("PPRF_L");
    const vi = !blocked("VI_L");
    const flm = !blocked("FLM_R");
    const iii = !blocked("III_R");
    if (!pprf) {
      explanation = "PPRF izquierda lesionada: no se genera la orden de mirar a la izquierda. Parálisis de mirada conjugada.";
      blockedPath = ["PPRF_L"];
    } else if (!vi) {
      explanation = "VI izquierdo lesionado: el ojo izquierdo no puede abducir.";
      activePath = ["PPRF_L"];
      blockedPath = ["VI_L"];
    } else if (!flm) {
      leftEye = "abducted"; leftNystagmus = true;
      explanation = "FLM derecho lesionado → OIN: el ojo izquierdo abduce con nistagmo. El ojo derecho no aduce.";
      activePath = ["PPRF_L", "VI_L"];
      blockedPath = ["FLM_R"];
    } else if (!iii) {
      leftEye = "abducted";
      explanation = "III derecho lesionado: señal llega por FLM pero III no ejecuta. Ojo izquierdo abduce normalmente.";
      activePath = ["PPRF_L", "VI_L", "FLM_R"];
      blockedPath = ["III_R"];
    } else {
      leftEye = "abducted"; rightEye = "adducted";
      explanation = "Circuito intacto: PPRF izq. → VI izq. (ojo izquierdo abduce) → cruza al FLM der. → III der. (ojo derecho aduce). Mirada conjugada normal.";
      activePath = ["PPRF_L", "VI_L", "FLM_R", "III_R"];
    }
  }

  if (command === "vor_right") {
    const vi = !blocked("VI_R");
    const flm = !blocked("FLM_L");
    const iii = !blocked("III_L");
    if (!vi) {
      explanation = "VI derecho lesionado: el VOR no puede activar el recto lateral derecho.";
      blockedPath = ["VI_R"];
    } else if (!flm) {
      rightEye = "abducted";
      explanation = "FLM izq. lesionado: el VOR abduce el ojo derecho (vestibular → VI directamente) pero NO aduce el izquierdo. El VOR usa el mismo cable roto.";
      activePath = ["VI_R"]; blockedPath = ["FLM_L"];
    } else if (!iii) {
      rightEye = "abducted";
      explanation = "VOR abduce ojo derecho pero III izq. lesionado → ojo izquierdo no aduce.";
      activePath = ["VI_R", "FLM_L"]; blockedPath = ["III_L"];
    } else {
      rightEye = "abducted"; leftEye = "adducted";
      explanation = blocked("PPRF_R")
        ? "¡El VOR VENCE la parálisis de la PPRF! Vestibular activa al VI directamente, sin pasar por la PPRF. Ambos ojos se mueven."
        : "VOR intacto: vestibular → VI der. → abduce + FLM izq. → III izq. → aduce.";
      activePath = ["VI_R", "FLM_L", "III_L"];
    }
  }

  if (command === "vor_left") {
    const vi = !blocked("VI_L");
    const flm = !blocked("FLM_R");
    const iii = !blocked("III_R");
    if (!vi) {
      explanation = "VI izquierdo lesionado: el VOR no puede ejecutarse.";
      blockedPath = ["VI_L"];
    } else if (!flm) {
      leftEye = "abducted";
      explanation = "FLM der. lesionado: VOR abduce ojo izquierdo pero NO aduce el derecho. El VOR usa el mismo cable roto.";
      activePath = ["VI_L"]; blockedPath = ["FLM_R"];
    } else if (!iii) {
      leftEye = "abducted";
      explanation = "VOR abduce ojo izquierdo pero III der. lesionado.";
      activePath = ["VI_L", "FLM_R"]; blockedPath = ["III_R"];
    } else {
      leftEye = "abducted"; rightEye = "adducted";
      explanation = blocked("PPRF_L")
        ? "¡El VOR VENCE la parálisis de la PPRF! Vestibular bypasea la PPRF y activa el VI directamente."
        : "VOR intacto: ambos ojos se mueven conjugadamente a la izquierda.";
      activePath = ["VI_L", "FLM_R", "III_R"];
    }
  }

  if (command === "convergence") {
    const iiiL = !blocked("III_L");
    const iiiR = !blocked("III_R");
    if (iiiL) leftEye = "adducted";
    if (iiiR) rightEye = "adducted";
    if (iiiL && iiiR) {
      explanation = "Convergencia conservada: circuito mesencefálico propio que NO pasa por el FLM. Ambos ojos aducen. Confirma que el recto medial y el III funcionan.";
    } else if (!iiiL && !iiiR) {
      explanation = "Ambos III lesionados: convergencia abolida.";
    } else {
      explanation = `III ${!iiiL ? "izq." : "der."} lesionado: solo aduce el ojo ${iiiL ? "izquierdo" : "derecho"}.`;
    }
    activePath = [iiiL && "III_L", iiiR && "III_R"].filter(Boolean);
    blockedPath = [!iiiL && "III_L", !iiiR && "III_R"].filter(Boolean);
  }

  return { leftEye, rightEye, leftNystagmus, rightNystagmus, explanation, activePath, blockedPath };
}

function Eye({ side, state, nystagmus }) {
  const off = state === "adducted" ? (side === "left" ? 12 : -12) : state === "abducted" ? (side === "left" ? -12 : 12) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", letterSpacing: "0.04em" }}>
        {side === "left" ? "OJO IZQ." : "OJO DER."}
      </div>
      <div style={{ position: "relative" }}>
        <svg viewBox="0 0 94 58" width="94" height="58">
          <ellipse cx="47" cy="29" rx="44" ry="27" fill="#f8fafc" stroke="#64748b" strokeWidth="1"/>
          <circle cx={47 + off} cy="29" r="14" fill="#4a7a5a" style={{ transition: "cx 0.25s ease" }}/>
          <circle cx={47 + off} cy="29" r="7" fill="#1e293b" style={{ transition: "cx 0.25s ease" }}/>
          <circle cx={47 + off - 3} cy="25" r="2.5" fill="#fff" opacity="0.5" style={{ transition: "cx 0.25s ease" }}/>
        </svg>
        {nystagmus && (
          <div style={{ position: "absolute", bottom: -14, left: "50%", transform: "translateX(-50%)", fontSize: 9, color: "#f87171", fontWeight: 700, whiteSpace: "nowrap", animation: "pls 0.7s infinite" }}>
            ↔ nistagmo
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", width: 90, fontSize: 8, color: "#64748b", padding: "0 4px" }}>
        <span>{side === "left" ? "R.Lat" : "R.Med"}</span>
        <span>{side === "left" ? "R.Med" : "R.Lat"}</span>
      </div>
    </div>
  );
}

function StructureNode({ id, struct, isLesioned, isActive, isBlocked, mode, onClick }) {
  const palette = struct.level === "midbrain" ? ["#ede9fe","#7c3aed","#26215c"]
    : struct.level === "pons" ? ["#dbeafe","#2563eb","#042c53"]
    : ["#e1f5ee","#0d9488","#04342c"];
  const [bg, border, text] = palette;

  return (
    <div onClick={onClick} style={{
      position: "absolute", left: `${struct.x}%`, top: `${struct.y}%`, transform: "translate(-50%, -50%)",
      background: isBlocked ? "#fee2e2" : isActive ? "#d1fae5" : bg,
      border: `2px solid ${isBlocked ? "#e24b4a" : isActive ? "#059669" : border}`,
      borderRadius: 10, padding: "6px 12px", cursor: "pointer", userSelect: "none",
      transition: "all 0.2s",
      boxShadow: isActive ? "0 0 14px rgba(5,150,105,0.4)" : isBlocked ? "0 0 14px rgba(226,75,74,0.35)" : "0 1px 3px rgba(0,0,0,0.06)",
      zIndex: isLesioned ? 10 : 2, textAlign: "center", minWidth: 68,
    }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: isBlocked ? "#991b1b" : isActive ? "#065f46" : text, lineHeight: 1.1 }}>
        {struct.label}
      </div>
      {isLesioned && (
        <div style={{
          position: "absolute", top: -9, right: -9, width: 22, height: 22, borderRadius: "50%",
          background: "#dc2626", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 13, fontWeight: 800, boxShadow: "0 2px 8px rgba(220,38,38,0.5)"
        }}>✕</div>
      )}
      {mode === "lesion" && (
        <div style={{ position: "absolute", inset: -2, borderRadius: 12, border: "2px dashed #dc262666", pointerEvents: "none" }}/>
      )}
    </div>
  );
}

// Compute pixel coords for circuit lines from percentage positions
function getCoords(id, containerW, containerH) {
  const s = STRUCTURES[id];
  return { x: (s.x / 100) * containerW, y: (s.y / 100) * containerH };
}

function CircuitPaths({ activePath, blockedPath, lesions, containerW, containerH }) {
  if (!containerW) return null;

  const getC = (id) => getCoords(id, containerW, containerH);

  // Define both full circuits
  const circuits = [
    { // Right gaze circuit
      segments: [
        { from: "PPRF_R", to: "VI_R" },
        { from: "VI_R", to: "FLM_L" },
        { from: "FLM_L", to: "III_L" },
      ],
      color: "#3b82f6",
      label: "Circuito mirada derecha"
    },
    { // Left gaze circuit
      segments: [
        { from: "PPRF_L", to: "VI_L" },
        { from: "VI_L", to: "FLM_R" },
        { from: "FLM_R", to: "III_R" },
      ],
      color: "#8b5cf6",
      label: "Circuito mirada izquierda"
    }
  ];

  const allActive = new Set(activePath);
  const allBlocked = new Set(blockedPath);

  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible" }}>
      <defs>
        <marker id="arr-active" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M2 2L8 5L2 8" fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
        <marker id="arr-blocked" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M2 2L8 5L2 8" fill="none" stroke="#e24b4a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
        <marker id="arr-idle-r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M2 2L8 5L2 8" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
        <marker id="arr-idle-l" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M2 2L8 5L2 8" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
      </defs>

      {circuits.map((circuit, ci) => (
        circuit.segments.map((seg, si) => {
          const f = getC(seg.from);
          const t = getC(seg.to);

          // Determine segment state
          const fromActive = allActive.has(seg.from);
          const toActive = allActive.has(seg.to);
          const fromBlocked = allBlocked.has(seg.from);
          const toBlocked = allBlocked.has(seg.to);
          const segIsActive = fromActive && (toActive || toBlocked);
          const segIsBlocked = (fromActive || fromBlocked) && toBlocked;
          const isLesionedSeg = lesions.has(seg.to);

          let stroke, opacity, dasharray, markerEnd;

          if (segIsBlocked) {
            stroke = "#e24b4a";
            opacity = 0.7;
            dasharray = "4 4";
            markerEnd = "url(#arr-blocked)";
          } else if (segIsActive) {
            stroke = "#059669";
            opacity = 0.9;
            dasharray = "none";
            markerEnd = "url(#arr-active)";
          } else {
            stroke = circuit.color;
            opacity = 0.18;
            dasharray = "5 4";
            markerEnd = ci === 0 ? "url(#arr-idle-r)" : "url(#arr-idle-l)";
          }

          // For crossing segments (VI→FLM), use an L-shaped path
          const isCross = seg.from.startsWith("VI") && seg.to.startsWith("FLM");
          const midY = (f.y + t.y) / 2;

          return (
            <g key={`${ci}-${si}`}>
              {isCross ? (
                <path
                  d={`M${f.x} ${f.y} L${f.x} ${midY} L${t.x} ${midY} L${t.x} ${t.y}`}
                  fill="none" stroke={stroke} strokeWidth={segIsActive || segIsBlocked ? 2.2 : 1.2}
                  strokeDasharray={dasharray} opacity={opacity}
                  markerEnd={markerEnd}
                  style={{ transition: "all 0.3s ease" }}
                />
              ) : (
                <line
                  x1={f.x} y1={f.y} x2={t.x} y2={t.y}
                  stroke={stroke} strokeWidth={segIsActive || segIsBlocked ? 2.2 : 1.2}
                  strokeDasharray={dasharray} opacity={opacity}
                  markerEnd={markerEnd}
                  style={{ transition: "all 0.3s ease" }}
                />
              )}
              {/* Cross label */}
              {isCross && (segIsActive || segIsBlocked) && (
                <text x={(f.x + t.x) / 2} y={midY - 6} textAnchor="middle" fontSize="9" fontWeight="600"
                  fill={segIsBlocked ? "#e24b4a" : "#059669"} opacity="0.8">
                  cruza
                </text>
              )}
            </g>
          );
        })
      ))}

      {/* VI → Eye lines (abduction paths) */}
      {["VI_R", "VI_L"].map(viId => {
        const viCoords = getC(viId);
        const isRight = viId === "VI_R";
        const eyeX = isRight ? containerW * 0.88 : containerW * 0.12;
        const eyeY = 0;

        const isAct = allActive.has(viId) && !allBlocked.has(viId);

        return (
          <line key={`abd-${viId}`}
            x1={viCoords.x + (isRight ? 30 : -30)} y1={viCoords.y}
            x2={eyeX} y2={eyeY + 8}
            stroke={isAct ? "#059669" : "#64748b"}
            strokeWidth={isAct ? 1.8 : 0.8}
            strokeDasharray={isAct ? "none" : "4 5"}
            opacity={isAct ? 0.6 : 0.1}
            markerEnd={isAct ? "url(#arr-active)" : "none"}
            style={{ transition: "all 0.3s ease" }}
          />
        );
      })}

      {/* III → Eye lines (adduction paths) */}
      {["III_L", "III_R"].map(iiiId => {
        const iiiCoords = getC(iiiId);
        const isRight = iiiId === "III_R";
        const eyeX = isRight ? containerW * 0.72 : containerW * 0.28;
        const eyeY = 0;

        const isAct = allActive.has(iiiId) && !allBlocked.has(iiiId);

        return (
          <line key={`add-${iiiId}`}
            x1={iiiCoords.x} y1={iiiCoords.y - 14}
            x2={eyeX} y2={eyeY + 8}
            stroke={isAct ? "#059669" : "#64748b"}
            strokeWidth={isAct ? 1.8 : 0.8}
            strokeDasharray={isAct ? "none" : "4 5"}
            opacity={isAct ? 0.6 : 0.1}
            markerEnd={isAct ? "url(#arr-active)" : "none"}
            style={{ transition: "all 0.3s ease" }}
          />
        );
      })}
    </svg>
  );
}

const PRESETS = [
  { label: "OIN izquierda", lesions: ["FLM_L"], cmd: "look_right" },
  { label: "Sd. uno y medio", lesions: ["PPRF_L", "FLM_L", "VI_L"], cmd: "look_right" },
  { label: "Parálisis PPRF", lesions: ["PPRF_R"], cmd: "look_right" },
  { label: "III bilateral", lesions: ["III_L", "III_R"], cmd: "convergence" },
];

export default function App() {
  const [lesions, setLesions] = useState(new Set());
  const [mode, setMode] = useState("command");
  const [command, setCommand] = useState(null);
  const [eyeState, setEyeState] = useState({ leftEye: "center", rightEye: "center", leftNystagmus: false, rightNystagmus: false, explanation: "", activePath: [], blockedPath: [] });
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const brainstemRef = useCallback(node => {
    if (node) {
      const rect = node.getBoundingClientRect();
      setContainerSize({ w: rect.width, h: rect.height });
      const ro = new ResizeObserver(entries => {
        const r = entries[0].contentRect;
        setContainerSize({ w: r.width, h: r.height });
      });
      ro.observe(node);
    }
  }, []);

  const toggleLesion = useCallback((id) => {
    setLesions(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }, []);

  useEffect(() => {
    if (command) {
      setEyeState(computeEyeState(command, lesions));
    } else {
      setEyeState({ leftEye: "center", rightEye: "center", leftNystagmus: false, rightNystagmus: false, explanation: "", activePath: [], blockedPath: [] });
    }
  }, [command, lesions]);

  const handleStructClick = (id) => {
    if (mode === "lesion") toggleLesion(id);
  };

  const structs = [
    { id: "III_L", x: 28, y: 20, level: "midbrain" },
    { id: "III_R", x: 72, y: 20, level: "midbrain" },
    { id: "FLM_L", x: 42, y: 38, level: "mid" },
    { id: "FLM_R", x: 58, y: 38, level: "mid" },
    { id: "VI_L", x: 25, y: 52, level: "pons" },
    { id: "VI_R", x: 75, y: 52, level: "pons" },
    { id: "PPRF_L", x: 25, y: 72, level: "pons" },
    { id: "PPRF_R", x: 75, y: 72, level: "pons" },
  ];

  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(180deg, #0c1322 0%, #15203a 100%)",
      fontFamily: "'Segoe UI', system-ui, sans-serif", color: "#e2e8f0",
      padding: "14px 10px", display: "flex", flexDirection: "column", gap: 10,
    }}>
      <style>{`@keyframes pls { 0%,100%{opacity:1} 50%{opacity:0.3} }`}</style>

      {/* Title */}
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: "#f0f4f8", fontFamily: "Georgia, serif" }}>Simulador del circuito oculomotor</div>
        <div style={{ fontSize: 11, color: "#64748b" }}>Colocá lesiones y probá comandos de mirada</div>
      </div>

      {/* Eyes */}
      <div style={{
        display: "flex", justifyContent: "center", alignItems: "flex-start", gap: 40,
        background: "rgba(255,255,255,0.035)", borderRadius: 12, padding: "12px 16px 22px",
        border: "1px solid rgba(255,255,255,0.06)"
      }}>
        <Eye side="left" state={eyeState.leftEye} nystagmus={eyeState.leftNystagmus} />
        <div style={{ alignSelf: "center", fontSize: 18, opacity: 0.3, marginTop: 8 }}>
          {command === "look_right" || command === "vor_right" ? "→" : command === "look_left" || command === "vor_left" ? "←" : command === "convergence" ? "↙↘" : "·"}
        </div>
        <Eye side="right" state={eyeState.rightEye} nystagmus={eyeState.rightNystagmus} />
      </div>

      {/* Mode toggle */}
      <div style={{ display: "flex", gap: 6, justifyContent: "center" }}>
        <button onClick={() => setMode("command")} style={{
          padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
          border: mode === "command" ? "2px solid #0d9488" : "1px solid rgba(255,255,255,0.1)",
          background: mode === "command" ? "rgba(13,148,136,0.15)" : "rgba(255,255,255,0.03)",
          color: mode === "command" ? "#5eead4" : "#94a3b8",
        }}>Comandos</button>
        <button onClick={() => setMode("lesion")} style={{
          padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
          border: mode === "lesion" ? "2px solid #dc2626" : "1px solid rgba(255,255,255,0.1)",
          background: mode === "lesion" ? "rgba(220,38,38,0.15)" : "rgba(255,255,255,0.03)",
          color: mode === "lesion" ? "#fca5a5" : "#94a3b8",
        }}>Lesiones ✕</button>
        {lesions.size > 0 && (
          <button onClick={() => { setLesions(new Set()); setCommand(null); }} style={{
            padding: "6px 10px", borderRadius: 8, fontSize: 11, cursor: "pointer",
            border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", color: "#94a3b8"
          }}>Limpiar</button>
        )}
      </div>

      {mode === "lesion" && (
        <div style={{ textAlign: "center", fontSize: 11, color: "#fca5a5" }}>
          Tocá una estructura para colocar o quitar lesión
        </div>
      )}

      {/* Brainstem */}
      <div ref={brainstemRef} style={{
        position: "relative", background: "rgba(255,255,255,0.025)", borderRadius: 14,
        border: "1px solid rgba(255,255,255,0.06)", height: 290, overflow: "visible",
      }}>
        {/* Level labels */}
        <div style={{ position: "absolute", left: 4, top: "14%", fontSize: 8, color: "#475569", writingMode: "vertical-lr", transform: "rotate(180deg)", letterSpacing: "0.05em" }}>MESENCÉFALO</div>
        <div style={{ position: "absolute", left: 4, top: "55%", fontSize: 8, color: "#475569", writingMode: "vertical-lr", transform: "rotate(180deg)", letterSpacing: "0.05em" }}>PROTUBERANCIA</div>
        <div style={{ position: "absolute", left: "8%", right: "8%", top: "32%", height: 1, borderTop: "1px dashed rgba(255,255,255,0.07)" }}/>
        <div style={{ position: "absolute", left: "50%", top: "6%", bottom: "6%", width: 1, background: "rgba(255,255,255,0.04)" }}/>
        <div style={{ position: "absolute", left: "50%", bottom: "2%", transform: "translateX(-50%)", fontSize: 8, color: "#334155" }}>línea media</div>

        {/* Circuit pathway lines */}
        <CircuitPaths
          activePath={eyeState.activePath}
          blockedPath={eyeState.blockedPath}
          lesions={lesions}
          containerW={containerSize.w}
          containerH={containerSize.h}
        />

        {/* Structure nodes */}
        {structs.map(s => (
          <StructureNode key={s.id} id={s.id} struct={STRUCTURES[s.id]}
            isLesioned={lesions.has(s.id)}
            isActive={eyeState.activePath.includes(s.id)}
            isBlocked={eyeState.blockedPath.includes(s.id)}
            mode={mode} onClick={() => handleStructClick(s.id)}
          />
        ))}

        {/* Circuit legend overlay */}
        <div style={{ position: "absolute", bottom: 6, right: 10, display: "flex", gap: 12, fontSize: 8, color: "#64748b" }}>
          <span><span style={{ color: "#3b82f6" }}>- - -</span> Circ. derecho</span>
          <span><span style={{ color: "#8b5cf6" }}>- - -</span> Circ. izquierdo</span>
        </div>
      </div>

      {/* Command buttons */}
      {mode === "command" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { cmd: "look_left", label: "← Mirar izq.", c: "#2563EB" },
              { cmd: "look_right", label: "Mirar der. →", c: "#2563EB" },
            ].map(({ cmd, label, c }) => (
              <button key={cmd}
                onMouseDown={() => setCommand(cmd)} onMouseUp={() => setCommand(null)} onMouseLeave={() => setCommand(null)}
                onTouchStart={(e) => { e.preventDefault(); setCommand(cmd); }} onTouchEnd={() => setCommand(null)}
                style={{
                  flex: 1, padding: "12px 8px", borderRadius: 10, fontSize: 13, fontWeight: 600,
                  cursor: "pointer", border: `1px solid ${c}55`,
                  background: command === cmd ? `${c}22` : "rgba(255,255,255,0.03)",
                  color: command === cmd ? "#93c5fd" : "#94a3b8", transition: "all 0.15s"
                }}>{label}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { cmd: "vor_left", label: "⟳ VOR izq.", c: "#7C3AED" },
              { cmd: "vor_right", label: "VOR der. ⟲", c: "#7C3AED" },
              { cmd: "convergence", label: "Convergencia", c: "#F59E0B" },
            ].map(({ cmd, label, c }) => (
              <button key={cmd}
                onMouseDown={() => setCommand(cmd)} onMouseUp={() => setCommand(null)} onMouseLeave={() => setCommand(null)}
                onTouchStart={(e) => { e.preventDefault(); setCommand(cmd); }} onTouchEnd={() => setCommand(null)}
                style={{
                  flex: 1, padding: "10px 6px", borderRadius: 10, fontSize: 12, fontWeight: 600,
                  cursor: "pointer", border: `1px solid ${c}44`,
                  background: command === cmd ? `${c}22` : "rgba(255,255,255,0.03)",
                  color: command === cmd ? "#d4d4d8" : "#94a3b8", transition: "all 0.15s"
                }}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Presets */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
        <span style={{ fontSize: 10, color: "#475569", alignSelf: "center" }}>Presets:</span>
        {PRESETS.map((p, i) => (
          <button key={i} onClick={() => {
            setLesions(new Set(p.lesions)); setCommand(p.cmd); setMode("command");
            setTimeout(() => setCommand(null), 2500);
          }} style={{
            padding: "3px 9px", borderRadius: 6, fontSize: 10, cursor: "pointer",
            border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)", color: "#94a3b8"
          }}>{p.label}</button>
        ))}
      </div>

      {/* Explanation */}
      <div style={{
        background: eyeState.explanation ? "rgba(13,148,136,0.06)" : "rgba(255,255,255,0.015)",
        border: `1px solid ${eyeState.explanation && command ? "rgba(13,148,136,0.2)" : "rgba(255,255,255,0.04)"}`,
        borderRadius: 12, padding: "10px 13px", minHeight: 50, transition: "all 0.3s"
      }}>
        <div style={{ fontSize: 9, fontWeight: 700, color: eyeState.explanation ? "#0d9488" : "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>
          {command ? "Explicación" : "Instrucciones"}
        </div>
        <div style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.55 }}>
          {eyeState.explanation || "Mantené presionado un botón de comando para ver los ojos moverse. Usá el modo Lesiones para colocar ✕ en las estructuras y ver cómo se afecta el circuito."}
        </div>
      </div>

      {/* Active lesions */}
      {lesions.size > 0 && (
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
          <span style={{ fontSize: 10, color: "#dc2626", alignSelf: "center" }}>Lesiones:</span>
          {[...lesions].map(id => (
            <span key={id} onClick={() => toggleLesion(id)} style={{
              fontSize: 10, padding: "2px 7px", borderRadius: 5,
              background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.2)",
              color: "#fca5a5", cursor: "pointer"
            }}>{STRUCTURES[id].label} ✕</span>
          ))}
        </div>
      )}
    </div>
  );
}
