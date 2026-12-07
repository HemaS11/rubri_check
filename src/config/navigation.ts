import {
  BookOpen,
  ClipboardList,
  FileCheck2,
  Layers,
  LayoutDashboard,
  Scale,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  mobileLabel: string;
  path: string;
  icon: LucideIcon;
  eyebrow: string;
  description: string;
  accentTone: 'blush' | 'champagne';
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Home',
    path: '/',
    icon: LayoutDashboard,
    eyebrow: 'Faculty Overview',
    description:
      'Track grading cadence, rubric alignment, and recent cohort feedback summaries at a glance.',
    accentTone: 'blush',
  },
  {
    id: 'subjects',
    label: 'Subjects',
    mobileLabel: 'Subjects',
    path: '/subjects',
    icon: BookOpen,
    eyebrow: 'Course Archives',
    description:
      'Organize rubrics, exam sessions, and student evaluations separately by course or subject.',
    accentTone: 'champagne',
  },
  {
    id: 'rubric-builder',
    label: 'Rubric Builder',
    mobileLabel: 'Rubrics',
    path: '/rubrics',
    icon: ClipboardList,
    eyebrow: 'Criteria Architecture',
    description:
      'Author structured evaluation criteria, performance levels, and point weights for each assignment.',
    accentTone: 'champagne',
  },
  {
    id: 'evaluate',
    label: 'Evaluate',
    mobileLabel: 'Evaluate',
    path: '/evaluate',
    icon: FileCheck2,
    eyebrow: 'Individual Review',
    description:
      'Review student responses side-by-side with rubric bands and craft calm, actionable feedback.',
    accentTone: 'blush',
  },
  {
    id: 'batch-test',
    label: 'Batch Test',
    mobileLabel: 'Batch',
    path: '/batch',
    icon: Layers,
    eyebrow: 'Calibration Runs',
    description:
      'Test rubrics across sample answer sets to verify scoring consistency before releasing grades.',
    accentTone: 'champagne',
  },
  {
    id: 'bias-check',
    label: 'Bias Check',
    mobileLabel: 'Bias',
    path: '/bias',
    icon: Scale,
    eyebrow: 'Fairness Diagnostics',
    description:
      'Inspect score distributions and phrasing sensitivity across cohorts to catch unintended drift.',
    accentTone: 'blush',
  },
  {
    id: 'responsible-ai',
    label: 'Responsible AI',
    mobileLabel: 'Ethics',
    path: '/responsible-ai',
    icon: ShieldCheck,
    eyebrow: 'Governance & Transparency',
    description:
      'Configure human-in-the-loop checkpoints, confidence thresholds, and audit trails for academic integrity.',
    accentTone: 'champagne',
  },
];

export function getNavItemByPath(pathname: string): NavItem {
  if (pathname.startsWith('/subjects/')) {
    return NAV_ITEMS.find((item) => item.path === '/subjects') ?? NAV_ITEMS[0];
  }
  return NAV_ITEMS.find((item) => item.path === pathname) ?? NAV_ITEMS[0];
}
