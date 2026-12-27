import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Terminal,
  UserCheck,
} from 'lucide-react';
import { computeLiveKeystrokeSignature, verifyMasterPortalLogin } from '../utils/auth';
import { Icon3DBadge } from './Icon3DBadge';
import { InfoStarTooltip } from './InfoStarTooltip';
import loginBackdropImg from '../assets/images/finpay_login_backdrop_1798339813933.jpg';

interface Modern3DLoginPortalProps {
  onAuthenticated: (sessionSignature: string) => void;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

const PROGRAMMER_CODE_SNIPPETS = [
  {
    module: 'vaultCipher.ts',
    lines: [
      'export async function verifyQuantumSession(token: Uint8Array) {',
      '  const digest = await crypto.subtle.digest("SHA-256", token);',
      '  const matrix = Float64Array.from({ length: 16 }, (_, i) => i * 1.618);',
      '  return { status: "VERIFIED_AES_256_GCM", entropyBits: 256, matrix };',
      '}',
    ],
  },
  {
    module: 'financialEngine.ts',
    lines: [
      'export function computeLiquidLedger(period: MonthlyPeriodData) {',
      '  const netFlow = period.openingBalance + period.totalIncome;',
      '  const allocation = period.fixedCostActual + period.dailyTrackerTotal;',
      '  return { closingBalance: netFlow - allocation - period.savingActual };',
      '}',
    ],
  },
  {
    module: 'cloudSyncStream.ts',
    lines: [
      'export function streamRealtimeLedger(endpoint: string) {',
      '  const sse = new EventSource(`${endpoint}/api/events`);',
      '  sse.addEventListener("SYNC_UPDATED", (pkt) => commitSnapshot(pkt));',
      '  return { protocol: "SSE_HTTP2_TLS1.3", syncState: "ACTIVE" };',
      '}',
    ],
  },
];

export const Modern3DLoginPortal: React.FC<Modern3DLoginPortalProps> = ({ onAuthenticated }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Interactive 3D Mouse Tilt State
  const [tilt, setTilt] = useState<{ rx: number; ry: number; mx: number; my: number }>({
    rx: 0,
    ry: 0,
    mx: 0.5,
    my: 0.5,
  });
  const tiltRef = useRef({ rx: 0, ry: 0 });

  // Programmer Code Typing Animation State
  const [snippetIndex, setSnippetIndex] = useState(0);
  const [typedChars, setTypedChars] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeSnippet = PROGRAMMER_CODE_SNIPPETS[snippetIndex];
  const fullSnippetText = useMemo(() => activeSnippet.lines.join('\n'), [activeSnippet]);

  // Cycle and type programmer code snippets smoothly
  useEffect(() => {
    const interval = setInterval(() => {
      setTypedChars((prev) => {
        if (prev < fullSnippetText.length + 12) {
          return prev + 4;
        }
        setSnippetIndex((idx) => (idx + 1) % PROGRAMMER_CODE_SNIPPETS.length);
        return 0;
      });
    }, 120);
    return () => clearInterval(interval);
  }, [fullSnippetText]);

  // 3D Interactive Hypercube, Octahedron & Constellation Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let angleX = 0.4;
    let angleY = 0.6;
    let angleZ = 0.2;

    // Outer cube vertices (-1 to 1)
    const outerCube: Point3D[] = [
      { x: -1, y: -1, z: -1 },
      { x: 1, y: -1, z: -1 },
      { x: 1, y: 1, z: -1 },
      { x: -1, y: 1, z: -1 },
      { x: -1, y: -1, z: 1 },
      { x: 1, y: -1, z: 1 },
      { x: 1, y: 1, z: 1 },
      { x: -1, y: 1, z: 1 },
    ];

    // Inner tesseract core vertices (-0.52 to 0.52)
    const innerCube: Point3D[] = outerCube.map((v) => ({
      x: v.x * 0.52,
      y: v.y * 0.52,
      z: v.z * 0.52,
    }));

    const cubeEdges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    // Floating 3D programmer nodes
    const orbitalNodes = Array.from({ length: 24 }, (_, i) => {
      const phi = Math.acos(-1 + (2 * i) / 24);
      const theta = Math.sqrt(24 * Math.PI) * phi;
      return {
        x: 1.75 * Math.cos(theta) * Math.sin(phi),
        y: 1.75 * Math.sin(theta) * Math.sin(phi),
        z: 1.75 * Math.cos(phi),
        label: i % 3 === 0 ? `0x${(i + 16).toString(16).toUpperCase()}` : null,
      };
    });

    const rotate3D = (p: Point3D, ax: number, ay: number, az: number): Point3D => {
      // Rotate X
      const cosX = Math.cos(ax);
      const sinX = Math.sin(ax);
      const y1 = p.y * cosX - p.z * sinX;
      const z1 = p.y * sinX + p.z * cosX;

      // Rotate Y
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const x2 = p.x * cosY + z1 * sinY;
      const z2 = -p.x * sinY + z1 * cosY;

      // Rotate Z
      const cosZ = Math.cos(az);
      const sinZ = Math.sin(az);
      const x3 = x2 * cosZ - y1 * sinZ;
      const y3 = x2 * sinZ + y1 * cosZ;

      return { x: x3, y: y3, z: z2 };
    };

    const project = (p: Point3D, width: number, height: number, scale: number) => {
      const fov = 4.2;
      const distance = fov / (fov + p.z);
      return {
        x: width / 2 + p.x * scale * distance,
        y: height / 2 + p.y * scale * distance,
        scale: distance,
        z: p.z,
      };
    };

    const renderFrame = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const scale = Math.min(width, height) * 0.205;
      angleX += 0.007 + tiltRef.current.rx * 0.0005;
      angleY += 0.011 + tiltRef.current.ry * 0.0005;
      angleZ += 0.004;

      // Ambient center radial glow
      const centerGlow = ctx.createRadialGradient(
        width / 2,
        height / 2,
        8,
        width / 2,
        height / 2,
        scale * 1.9
      );
      centerGlow.addColorStop(0, 'rgba(16, 185, 129, 0.20)');
      centerGlow.addColorStop(0.45, 'rgba(14, 165, 233, 0.16)');
      centerGlow.addColorStop(0.8, 'rgba(234, 179, 8, 0.12)');
      centerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, width, height);

      // Draw 3D Orbital Rings
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        const ringRadius = r === 0 ? 1.55 : 1.9;
        for (let step = 0; step <= 64; step++) {
          const theta = (step / 64) * Math.PI * 2;
          const rawPt: Point3D =
            r === 0
              ? { x: Math.cos(theta) * ringRadius, y: Math.sin(theta) * 0.45, z: Math.sin(theta) * ringRadius }
              : { x: Math.cos(theta) * 0.45, y: Math.cos(theta) * ringRadius, z: Math.sin(theta) * ringRadius };
          const rot = rotate3D(rawPt, angleX * 0.7, angleY * 0.8, angleZ);
          const proj = project(rot, width, height, scale);
          if (step === 0) ctx.moveTo(proj.x, proj.y);
          else ctx.lineTo(proj.x, proj.y);
        }
        ctx.strokeStyle = r === 0 ? 'rgba(2, 132, 199, 0.42)' : 'rgba(217, 119, 6, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Project outer & inner tesseract vertices
      const projOuter = outerCube.map((v) =>
        project(rotate3D(v, angleX, angleY, angleZ), width, height, scale)
      );
      const projInner = innerCube.map((v) =>
        project(rotate3D(v, -angleX * 1.2, angleY * 1.3, -angleZ), width, height, scale)
      );

      // Draw 4D hypercube connector struts (outer <-> inner)
      for (let i = 0; i < 8; i++) {
        const grad = ctx.createLinearGradient(
          projOuter[i].x,
          projOuter[i].y,
          projInner[i].x,
          projInner[i].y
        );
        grad.addColorStop(0, 'rgba(5, 150, 105, 0.65)');
        grad.addColorStop(1, 'rgba(2, 132, 199, 0.72)');
        ctx.beginPath();
        ctx.moveTo(projOuter[i].x, projOuter[i].y);
        ctx.lineTo(projInner[i].x, projInner[i].y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Draw Outer Cube Edges
      cubeEdges.forEach(([a, b]) => {
        const grad = ctx.createLinearGradient(
          projOuter[a].x,
          projOuter[a].y,
          projOuter[b].x,
          projOuter[b].y
        );
        grad.addColorStop(0, 'rgba(5, 150, 105, 0.92)');
        grad.addColorStop(1, 'rgba(2, 132, 199, 0.92)');
        ctx.beginPath();
        ctx.moveTo(projOuter[a].x, projOuter[a].y);
        ctx.lineTo(projOuter[b].x, projOuter[b].y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      });

      // Draw Inner Cube Edges
      cubeEdges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projInner[a].x, projInner[a].y);
        ctx.lineTo(projInner[b].x, projInner[b].y);
        ctx.strokeStyle = 'rgba(234, 179, 8, 0.9)';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      });

      // Draw Vertex Glow Nodes
      projOuter.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.6 * pt.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#059669';
        ctx.fill();
      });

      projInner.forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.0 * pt.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#eab308';
        ctx.fill();
      });

      // Draw Floating Orbital Programmer Nodes & Hex Addresses
      ctx.font = '600 10px "JetBrains Mono", monospace';
      orbitalNodes.forEach((node, idx) => {
        const rot = rotate3D(node, angleX * 0.45, -angleY * 0.6, angleZ * 0.3);
        const proj = project(rot, width, height, scale);
        const alpha = Math.max(0.28, Math.min(0.9, (proj.scale - 0.65) * 1.4));

        ctx.beginPath();
        ctx.arc(proj.x, proj.y, 2.2 * proj.scale, 0, Math.PI * 2);
        ctx.fillStyle = idx % 2 === 0 ? `rgba(2, 132, 199, ${alpha})` : `rgba(5, 150, 105, ${alpha})`;
        ctx.fill();

        if (node.label) {
          ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.92, alpha * 0.85)})`;
          ctx.fillText(node.label, proj.x + 6, proj.y + 3);
        }
      });

      animationFrameId = requestAnimationFrame(renderFrame);
    };

    renderFrame();
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = (nx - 0.5) * 10;
    const rx = (0.5 - ny) * 10;
    tiltRef.current = { rx, ry };
    setTilt({ rx, ry, mx: nx, my: ny });
  };

  const handleMouseLeave = () => {
    tiltRef.current = { rx: 0, ry: 0 };
    setTilt({ rx: 0, ry: 0, mx: 0.5, my: 0.5 });
  };

  const liveSignature = useMemo(
    () => computeLiveKeystrokeSignature(username, password),
    [username, password]
  );

  const entropyPercent = useMemo(() => {
    const totalLen = username.trim().length + password.length;
    return Math.min(100, Math.round((totalLen / 24) * 100));
  }, [username, password]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const verification = verifyMasterPortalLogin(username, password);
    if (!verification.success) {
      setErrorMessage(
        verification.error || 'Kredensial ID Pengguna atau Kata Sandi tidak dikenali.'
      );
      setShakeTrigger(false);
      setTimeout(() => setShakeTrigger(true), 10);
      return;
    }

    setIsUnlocking(true);
    setTimeout(() => {
      onAuthenticated(verification.sessionSignature || 'sha256:verified');
    }, 320);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="min-h-screen aurora-living-bg text-slate-900 relative overflow-hidden flex flex-col justify-between select-none"
    >
      {/* Generated Bright Green · Blue · Yellow · White 3D Glass Ribbon Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={loginBackdropImg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover fresh-bg-drift opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-white/75 via-emerald-50/45 to-sky-50/60" />
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 grid-floor-3d opacity-45 z-0" />

      {/* Minimal Top Bar */}
      <header className="relative z-20 max-w-7xl w-full mx-auto px-6 py-4 flex items-center justify-between border-b border-slate-200/75 bg-white/60 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Icon3DBadge tone="emerald" size="sm" delayIndex={0}>
            <Cpu className="w-4 h-4" />
          </Icon3DBadge>
          <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
            FinPay Pro ·{' '}
            <a
              href="https://www.mrofiqi.id/"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-gradient-to-r from-emerald-600 via-sky-600 to-amber-500 bg-clip-text text-transparent underline decoration-emerald-500/60 underline-offset-4 hover:opacity-80 transition-opacity cursor-pointer"
            >
              mrofiqi.id
            </a>
          </span>
        </div>

        <InfoStarTooltip
          tone="sky"
          title="Keamanan Portal"
          ariaLabel="Info keamanan portal login"
          content="Portal dilindungi sesi persisten terenkripsi dan sinkronisasi real-time lintas perangkat."
        />
      </header>

      {/* Main 2-Column 3D Interactive Stage */}
      <main className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 lg:py-8 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch perspective-stage-1200">
          {/* LEFT COLUMN (7 COLS): 3D Holographic Stage */}
          <section
            aria-label="Visualisasi 3D Arsitektur Sistem"
            style={{
              transform: `rotateX(${tilt.rx * 0.4}deg) rotateY(${tilt.ry * 0.4}deg)`,
              transition: 'transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="lg:col-span-7 rounded-3xl liquid-glass p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-xl"
          >
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-700">
                <Code2 className="w-4 h-4 text-sky-600" />
                <span>3D Spatial Financial Workspace</span>
                <InfoStarTooltip
                  tone="amber"
                  size="xs"
                  title="Tentang FinPay Pro"
                  ariaLabel="Info arsitektur sistem"
                  content="Dasbor analitik keuangan real-time dengan grafik 3D hidup, kontrol anggaran bulanan, tracker harian, dan Cloud Auto-Sync."
                />
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-slate-900">
                Manajemen &amp; Analitik Keuangan{' '}
                <span className="bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">
                  Modern
                </span>{' '}
                <span className="text-amber-500">3D</span>
              </h1>
            </div>

            <div className="relative z-10 my-4 flex flex-col items-center justify-center">
              <canvas
                ref={canvasRef}
                width={520}
                height={270}
                data-testid="login-3d-canvas"
                className="w-full max-w-[520px] h-[220px] sm:h-[260px] rounded-2xl bg-white/75 border border-sky-200/80 shadow-inner"
              />
            </div>

            <div className="relative z-10 rounded-2xl bg-[#0b1623] border border-emerald-400/35 p-4 font-mono text-xs shadow-lg">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[11px] font-semibold text-emerald-300">
                    {activeSnippet.module}
                  </span>
                </div>
                <span className="text-[10px] text-sky-300">Real-Time Engine</span>
              </div>

              <pre className="text-[11px] sm:text-xs leading-relaxed text-slate-100 overflow-x-auto min-h-[84px] whitespace-pre-wrap">
                <code>
                  {fullSnippetText.slice(0, typedChars)}
                  <span className="inline-block w-2 h-3.5 bg-yellow-400 ml-0.5 align-middle animate-pulse" />
                </code>
              </pre>
            </div>
          </section>

          {/* RIGHT COLUMN (5 COLS): Crisp Bright 3D Glass Login Form */}
          <section
            aria-label="Form Login Pengguna"
            style={{
              transform: `rotateX(${tilt.rx * 0.5}deg) rotateY(${tilt.ry * 0.5}deg)`,
              transition: 'transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className={`lg:col-span-5 rounded-3xl bg-white/95 backdrop-blur-md border border-sky-200/80 p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-[0_24px_50px_-14px_rgba(14,116,144,0.22)] ${
              shakeTrigger ? 'shake-error' : ''
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-sky-500 to-yellow-400"
            />

            <div className="space-y-6 relative z-10">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Akses Eksekutif</span>
                    <InfoStarTooltip
                      tone="emerald"
                      size="xs"
                      title="Petunjuk Login"
                      ariaLabel="Info login"
                      content="Masukkan ID Pengguna dan Kata Sandi rahasia Anda. Sesi tetap aktif sampai Anda menekan tombol Keluar."
                    />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Masuk ke FinPay Pro
                  </h2>
                </div>

                <Icon3DBadge tone="gold" size="lg" delayIndex={1}>
                  <Lock className="w-5 h-5" />
                </Icon3DBadge>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="login-error-alert"
                  className="rounded-2xl bg-rose-50 border border-rose-300 p-3.5 flex items-start gap-2.5 text-xs text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-rose-900">Verifikasi Gagal</p>
                    <p>{errorMessage}</p>
                  </div>
                </div>
              )}

              {isUnlocking && (
                <div
                  role="status"
                  className="rounded-2xl bg-emerald-50 border border-emerald-300 p-3.5 flex items-center gap-2.5 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 animate-bounce" />
                  <span className="font-bold">Akses diterima! Membuka dashboard...</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="space-y-2">
                  <label
                    htmlFor="master-login-username"
                    className="block text-xs font-bold text-slate-700"
                  >
                    ID Pengguna (Username)
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="master-login-username"
                      name="username"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Masukkan ID pengguna"
                      className="w-full pl-10 pr-4 py-3 rounded-2xl bg-sky-50/50 border border-sky-200 focus:border-emerald-500 focus:bg-white focus:outline-none text-sm text-slate-900 placeholder-slate-400 font-mono transition-colors select-text"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="master-login-password"
                    className="block text-xs font-bold text-slate-700"
                  >
                    Kata Sandi (Password)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-sky-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="master-login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="off"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-10 pr-11 py-3 rounded-2xl bg-sky-50/50 border border-sky-200 focus:border-sky-500 focus:bg-white focus:outline-none text-sm text-slate-900 placeholder-slate-400 font-mono transition-colors select-text"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan Kata Sandi' : 'Tampilkan Kata Sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-sky-50 to-yellow-50 border border-emerald-200/70 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-600 flex items-center gap-1.5 font-semibold">
                      <Layers className="w-3.5 h-3.5 text-sky-600" />
                      <span>Hash</span>
                    </span>
                    <span className="text-emerald-700 font-bold truncate max-w-[180px]">
                      {liveSignature}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-white overflow-hidden shadow-inner">
                    <div
                      style={{ width: `${entropyPercent}%` }}
                      className="h-full bg-gradient-to-r from-emerald-500 via-sky-500 to-yellow-400 liquid-bar-fill transition-all duration-200"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isUnlocking}
                  data-preserve-white="true"
                  className="btn-3d-emerald w-full py-3.5 px-6 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 liquid-btn cursor-pointer disabled:opacity-60 min-h-[48px]"
                >
                  <span>{isUnlocking ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="pt-4 mt-5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500 font-medium">
              <span>Sesi aktif permanen</span>
              <span className="font-mono font-bold text-emerald-700">TLS 1.3</span>
            </div>
          </section>
        </div>
      </main>

      <footer className="relative z-20 max-w-7xl w-full mx-auto px-6 py-3.5 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 border-t border-slate-200/70 bg-white/55 backdrop-blur-md">
        <span>FinPay Pro Enterprise</span>
        <a
          href="https://www.mrofiqi.id/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono font-bold text-emerald-700 hover:text-sky-700 underline decoration-emerald-500/50 transition-colors cursor-pointer"
        >
          mrofiqi.id
        </a>
      </footer>
    </div>
  );
};
