import { motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileText,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CountUpNumber } from '../components/ui/CountUpNumber';
import { useDemoMode } from '../context/DemoModeContext';
import { useToast } from '../context/ToastContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { getEffectiveScore as getUnifiedEffectiveScore } from '../lib/unifiedStore';
import type { EvaluationRecord } from '../types/rubricheck';

function getEffectiveScore(record: EvaluationRecord): number | null {
  return getUnifiedEffectiveScore(record);
}

export function DashboardPage() {
  const { isDemoMode } = useDemoMode();
  const {
    activeSubject,
    evaluations,
    rubric,
    setSelectedEvaluationId,
    loadDemoData,
  } = useWorkspace();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const scored = evaluations.filter((item) => item.aiResult !== null);
    const totalCount = evaluations.length;
    const avgScore =
      scored.length > 0
        ? scored.reduce(
            (sum, item) => sum + (getEffectiveScore(item) ?? 0),
            0,
          ) / scored.length
        : 0;

    const pendingQueue = evaluations.filter(
      (item) => item.facultyStatus !== 'verified',
    );
    const verifiedList = evaluations.filter(
      (
        item,
      ): item is EvaluationRecord & {
        verification: NonNullable<EvaluationRecord['verification']>;
      } => item.facultyStatus === 'verified' && item.verification !== null,
    );

    const exactMatches = verifiedList.filter(
      (item) =>
        item.aiResult !== null &&
        Math.abs(item.aiResult.total - item.verification.finalTotal) < 0.01,
    ).length;

    const matchRate =
      verifiedList.length > 0
        ? Math.round((exactMatches / verifiedList.length) * 100)
        : 0;

    return {
      totalCount,
      avgScore,
      needsReviewCount: pendingQueue.length,
      verifiedCount: verifiedList.length,
      matchRate,
      verifiedList,
    };
  }, [evaluations]);

  const distributionData = useMemo(() => {
    const buckets = [
      { band: '0–1', count: 0 },
      { band: '1.5–2', count: 0 },
      { band: '2.5–3', count: 0 },
      { band: '3.5–4', count: 0 },
      { band: '4.5–5', count: 0 },
    ];

    for (const item of evaluations) {
      const score = getEffectiveScore(item);
      if (score === null) continue;
      if (score <= 1) buckets[0].count += 1;
      else if (score <= 2) buckets[1].count += 1;
      else if (score <= 3) buckets[2].count += 1;
      else if (score <= 4) buckets[3].count += 1;
      else buckets[4].count += 1;
    }

    return buckets;
  }, [evaluations]);

  const aiVsTeacherData = useMemo(() => {
    return stats.verifiedList
      .filter((item) => item.aiResult !== null)
      .slice(0, 6)
      .reverse()
      .map((item) => ({
        student: item.rollNo || item.studentLabel.replace('Student ', ''),
        'AI Draft': item.aiResult!.total,
        'Teacher Final': item.verification.finalTotal,
      }));
  }, [stats.verifiedList]);

  const startNewEvaluation = () => {
    setSelectedEvaluationId(null);
    navigate('/evaluate');
  };

  const handleLoadDemoData = () => {
    loadDemoData();
    showToast({
      title: 'Demo data loaded',
      description: 'Restored 5 sample scripts and the Java polymorphism rubric.',
      tone: 'success',
    });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-6"
    >
      {/* Top header strip with Load demo data, Evaluate Answer, and Generate Project Report */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border bg-paper p-6 shadow-stationery sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-champagne/75 px-3 py-1 text-xs font-semibold text-mocha">
              <Sparkles className="h-3.5 w-3.5" />
              {isDemoMode ? 'Demo Cohort Active' : 'Live Faculty Records'}
            </span>
            <Link
              to="/subjects"
              className="inline-flex items-center gap-1.5 rounded-full border border-mocha/25 bg-blush/75 px-3 py-1 text-xs font-semibold text-mocha hover:bg-blush"
            >
              {activeSubject.name}
              {activeSubject.code ? ` (${activeSubject.code})` : ''}
            </Link>
          </div>
          <h2 className="mt-2.5 font-heading text-2xl font-semibold text-mocha">
            {rubric.title}
          </h2>
          <p className="mt-1 text-sm text-mocha-muted">
            Active Question:{' '}
            <span className="font-medium text-mocha">{rubric.question}</span>
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDemoData}
            className="btn-lift inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-border bg-bg px-4 py-2.5 text-sm font-medium text-mocha hover:bg-champagne/45"
          >
            <CheckCircle2 className="h-4 w-4" />
            Load demo data
          </button>

          <Link
            to="/report"
            className="btn-lift inline-flex items-center gap-1.5 rounded-2xl border border-border bg-champagne/80 px-4 py-2.5 text-sm font-semibold text-mocha shadow-stationery hover:bg-champagne"
          >
            <FileText className="h-4 w-4" />
            Generate Project Report
          </Link>

          <button
            type="button"
            onClick={startNewEvaluation}
            className="btn-lift inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-stationery transition-opacity hover:opacity-95"
          >
            <FileCheck2 className="h-4 w-4" />
            Evaluate Answer
          </button>
        </div>
      </div>

      {/* 4 KPI Cards in Blush */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-blush/70 p-5 shadow-stationery">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              Answers Evaluated
            </p>
            <ClipboardCheck className="h-4 w-4 text-mocha" />
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold text-mocha">
            <CountUpNumber value={stats.totalCount} />
          </p>
          <p className="mt-1 text-xs text-mocha/85">
            Stored locally in {isDemoMode ? 'demo' : 'live'} workspace
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-blush/70 p-5 shadow-stationery">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              Average Score
            </p>
            <Sparkles className="h-4 w-4 text-mocha" />
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold text-mocha">
            <CountUpNumber value={stats.avgScore} decimals={1} suffix=" / 5" />
          </p>
          <p className="mt-1 text-xs text-mocha/85">
            Uses faculty final score once verified
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-blush/70 p-5 shadow-stationery">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              Needs Review
            </p>
            <Clock className="h-4 w-4 text-mocha" />
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold text-mocha">
            <CountUpNumber value={stats.needsReviewCount} />
          </p>
          <p className="mt-1 text-xs text-mocha/85">
            Awaiting faculty sign-off or flag check
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-blush/70 p-5 shadow-stationery">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wide text-mocha uppercase">
              AI-Teacher Match Rate
            </p>
            <Scale className="h-4 w-4 text-mocha" />
          </div>
          <p className="mt-3 font-heading text-3xl font-semibold text-mocha">
            <CountUpNumber value={stats.matchRate} suffix="%" />
          </p>
          <p className="mt-1 text-xs text-mocha/85 tabular-nums">
            Exact total match across {stats.verifiedCount} verified
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Score Distribution Chart (Blush) */}
        <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                Score Distribution
              </h3>
              <p className="text-xs text-mocha-muted">
                Counts across 5-point rubric score bands
              </p>
            </div>
            <span className="rounded-full border border-border bg-blush/75 px-3 py-1 text-xs font-semibold text-mocha">
              Blush Series
            </span>
          </div>

          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={distributionData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#EBD5D0"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="band"
                  tick={{ fill: '#5A3E36', fontSize: 12 }}
                  axisLine={{ stroke: '#EBD5D0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#5A3E36', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(244, 195, 196, 0.2)' }}
                  contentStyle={{
                    backgroundColor: '#FFFDFB',
                    borderColor: '#EBD5D0',
                    borderRadius: '16px',
                    color: '#5A3E36',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Answers"
                  fill="#F4C3C4"
                  stroke="#5A3E36"
                  strokeWidth={1}
                  radius={[10, 10, 0, 0]}
                  isAnimationActive={!prefersReducedMotion}
                  animationDuration={650}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI vs Teacher Chart (Champagne) */}
        <div className="rounded-3xl border border-border bg-paper p-6 shadow-stationery">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-semibold text-mocha">
                AI Draft vs. Teacher Final
              </h3>
              <p className="text-xs text-mocha-muted">
                Calibration comparison across verified submissions
              </p>
            </div>
            <span className="rounded-full border border-border bg-champagne/80 px-3 py-1 text-xs font-semibold text-mocha">
              Champagne Series
            </span>
          </div>

          <div className="mt-5 h-64 w-full">
            {aiVsTeacherData.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-bg p-6 text-center text-sm text-mocha-muted">
                <p>
                  Verify at least one evaluation to plot AI vs. Teacher
                  calibration.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={startNewEvaluation}
                    className="btn-lift cursor-pointer rounded-2xl bg-mocha px-4 py-2 text-xs font-semibold text-ivory"
                  >
                    Evaluate First Answer
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadDemoData}
                    className="btn-lift cursor-pointer rounded-2xl border border-border bg-champagne px-4 py-2 text-xs font-semibold text-mocha"
                  >
                    Load demo data
                  </button>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={aiVsTeacherData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#EBD5D0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="student"
                    tick={{ fill: '#5A3E36', fontSize: 12 }}
                    axisLine={{ stroke: '#EBD5D0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 5]}
                    tick={{ fill: '#5A3E36', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(240, 221, 157, 0.25)' }}
                    contentStyle={{
                      backgroundColor: '#FFFDFB',
                      borderColor: '#EBD5D0',
                      borderRadius: '16px',
                      color: '#5A3E36',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', color: '#5A3E36' }}
                    formatter={(value) => (
                      <span className="font-medium text-mocha">{value}</span>
                    )}
                  />
                  <Bar
                    dataKey="AI Draft"
                    fill="#F4C3C4"
                    stroke="#5A3E36"
                    strokeWidth={1}
                    radius={[8, 8, 0, 0]}
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={650}
                  />
                  <Bar
                    dataKey="Teacher Final"
                    fill="#F0DD9D"
                    stroke="#5A3E36"
                    strokeWidth={1}
                    radius={[8, 8, 0, 0]}
                    isAnimationActive={!prefersReducedMotion}
                    animationDuration={750}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
