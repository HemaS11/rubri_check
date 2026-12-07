import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.SMOKE_URL || 'http://localhost:5173';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

const ROUTES = [
  { path: '/', slug: 'dashboard' },
  { path: '/subjects', slug: 'subjects' },
  { path: '/rubrics', slug: 'rubrics' },
  { path: '/evaluate', slug: 'evaluate' },
  { path: '/batch', slug: 'batch' },
  { path: '/class-results', slug: 'class-results' },
  { path: '/records-pdf', slug: 'records-pdf' },
  { path: '/bias', slug: 'bias' },
  { path: '/responsible-ai', slug: 'responsible-ai' },
  { path: '/report', slug: 'report' },
];

async function checkLayoutAndTokens(page, routePath, viewportName) {
  const report = await page.evaluate(() => {
    const docEl = document.documentElement;
    const horizontalOverflow = docEl.scrollWidth - docEl.clientWidth;

    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    function parseCssColor(cssColor) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    }

    function blendOver(fg, bg) {
      return {
        r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)),
        g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)),
        b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)),
        a: 1,
      };
    }

    function getEffectiveBg(el) {
      const chain = [];
      // If el itself is a container (e.g., button) with an absolute inset-0 pill child, include it
      for (const child of el.children) {
        const childStyle = window.getComputedStyle(child);
        if (childStyle.position === 'absolute' && childStyle.backgroundColor !== 'transparent') {
          const childParsed = parseCssColor(childStyle.backgroundColor);
          if (childParsed.a > 0) chain.unshift(childParsed);
        }
      }
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const bgStr = window.getComputedStyle(cur).backgroundColor;
        if (bgStr && bgStr !== 'transparent') {
          chain.unshift(parseCssColor(bgStr));
        }
        // Check positioned sibling background pills (e.g. Framer Motion layoutId pills)
        if (cur.parentElement) {
          for (const sib of cur.parentElement.children) {
            if (sib === cur) continue;
            const sibStyle = window.getComputedStyle(sib);
            if (sibStyle.position === 'absolute' && sibStyle.backgroundColor !== 'transparent') {
              const sibParsed = parseCssColor(sibStyle.backgroundColor);
              if (sibParsed.a > 0) {
                chain.unshift(sibParsed);
              }
            }
          }
        }
        cur = cur.parentElement;
      }
      let acc = { r: 255, g: 248, b: 243, a: 1 }; // --bg #FFF8F3
      for (const layer of chain) {
        if (layer.a > 0) acc = blendOver(layer, acc);
      }
      return acc;
    }

    function relativeLuminance({ r, g, b }) {
      const toLinear = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
    }

    function contrastRatio(c1, c2) {
      const l1 = relativeLuminance(c1);
      const l2 = relativeLuminance(c2);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    const MOCHA = { r: 90, g: 62, b: 54 };
    const IVORY = { r: 255, g: 248, b: 243 };

    function isClose(c1, c2) {
      return (
        Math.abs(c1.r - c2.r) <= 4 &&
        Math.abs(c1.g - c2.g) <= 4 &&
        Math.abs(c1.b - c2.b) <= 4
      );
    }

    const offTokenText = [];
    const lowContrast = [];

    const textElements = document.querySelectorAll(
      'h1, h2, h3, h4, p, span, a, button, th, td, label, li',
    );
    for (const el of textElements) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (!el.textContent || !el.textContent.trim()) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const fg = parseCssColor(style.color);
      // Verify the underlying un-alpha'd RGB matches Mocha or Ivory
      if (!isClose(fg, MOCHA) && !isClose(fg, IVORY)) {
        offTokenText.push({
          tag: el.tagName.toLowerCase(),
          text: el.textContent.trim().slice(0, 40),
          rawColor: style.color,
          parsed: fg,
        });
      }

      const bg = getEffectiveBg(el);
      const blendedFg = fg.a < 1 ? blendOver(fg, bg) : fg;
      const ratio = contrastRatio(blendedFg, bg);
      const fontSize = Number.parseFloat(style.fontSize) || 14;
      const fontWeight = Number.parseInt(style.fontWeight, 10) || 400;
      const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const minRatio = isLargeText ? 3.0 : 4.5;

      // Ignore intentionally muted placeholder dashes ("—") or empty table hints
      if (ratio < minRatio && el.textContent.trim() !== '—') {
        lowContrast.push({
          tag: el.tagName.toLowerCase(),
          text: el.textContent.trim().slice(0, 40),
          ratio: Number(ratio.toFixed(2)),
          minRatio,
        });
      }
    }

    return {
      scrollWidth: docEl.scrollWidth,
      clientWidth: docEl.clientWidth,
      horizontalOverflow,
      offTokenText: offTokenText.slice(0, 8),
      lowContrast: lowContrast.slice(0, 8),
    };
  });

  if (report.horizontalOverflow > 1) {
    throw new Error(
      `Horizontal overflow on ${routePath} (${viewportName}): scrollWidth=${report.scrollWidth} > clientWidth=${report.clientWidth}`,
    );
  }

  if (report.offTokenText.length > 0) {
    throw new Error(
      `Off-token text colors on ${routePath} (${viewportName}): ${JSON.stringify(report.offTokenText)}`,
    );
  }

  if (report.lowContrast.length > 0) {
    throw new Error(
      `Low WCAG AA contrast on ${routePath} (${viewportName}): ${JSON.stringify(report.lowContrast)}`,
    );
  }
}

async function prepareCleanScreenshot(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const dismissButtons = page.getByRole('button', {
    name: 'Dismiss notification',
  });
  const count = await dismissButtons.count();
  for (let i = count - 1; i >= 0; i -= 1) {
    await dismissButtons.nth(i).click().catch(() => {});
  }
  await page.waitForTimeout(220);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const savedScreenshots = [];

  try {
    // =====================================================
    // 1. DESKTOP (1440x900) INTERACTIVE + ROUTE CHECKS
    // =====================================================
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });

    // Seed old-format localStorage keys once before first navigation to test safe migration
    await desktopContext.addInitScript(() => {
      if (window.sessionStorage.getItem('smoke-seeded-old-keys')) return;
      window.sessionStorage.setItem('smoke-seeded-old-keys', '1');

      const oldRubric = {
        id: 'rubric-java-polymorphism',
        title: 'CS204 • Object-Oriented Java',
        question: 'Explain polymorphism in Java',
        updatedAt: '2026-12-05T09:00:00.000Z',
        criteria: [
          {
            id: 'crit-definition',
            name: 'Definition',
            max: 2,
            fullDescriptor: 'Superclass/interface reference dispatch',
            halfDescriptor: 'Many forms',
            zeroDescriptor: 'Missing',
          },
          {
            id: 'crit-example',
            name: 'Example',
            max: 2,
            fullDescriptor: 'Valid Java call',
            halfDescriptor: 'Syntax only',
            zeroDescriptor: 'None',
          },
          {
            id: 'crit-use',
            name: 'Use',
            max: 1,
            fullDescriptor: 'Extensibility',
            halfDescriptor: 'General',
            zeroDescriptor: 'None',
          },
        ],
      };

      window.localStorage.setItem(
        'rubricheck:active-rubric',
        JSON.stringify(oldRubric),
      );
      window.localStorage.setItem(
        'rubricheck:demo-evaluations',
        JSON.stringify([
          {
            id: 'legacy-eval-901',
            mode: 'demo',
            studentLabel: 'Legacy Student #901',
            question: 'Explain polymorphism in Java',
            rubricSnapshot: oldRubric,
            answer:
              'Polymorphism lets a superclass reference invoke overridden subclass methods cleanly.',
            aiResult: {
              criteria: [
                {
                  name: 'Definition',
                  max: 2,
                  awarded: 2,
                  evidence: 'superclass reference invoke overridden subclass methods',
                  reason: 'Clear dynamic dispatch definition.',
                },
                {
                  name: 'Example',
                  max: 2,
                  awarded: 0,
                  evidence: '',
                  reason: 'No code example.',
                },
                {
                  name: 'Use',
                  max: 1,
                  awarded: 0,
                  evidence: '',
                  reason: 'No use case.',
                },
              ],
              total: 2,
              tips: ['Add Java example.', 'Add design benefit.'],
              confidence: 'High',
              needs_review: false,
              injection_detected: false,
            },
            verification: null,
            promptVersion: 1,
            createdAt: '2026-12-05T10:00:00.000Z',
          },
        ]),
      );

      window.localStorage.setItem(
        'rubricheck:batch-rows-v2',
        JSON.stringify([
          {
            id: 'B99',
            rollNo: 'OLD-99',
            studentName: 'Legacy Batch Student',
            tag: 'Custom Script',
            answer:
              'Shape s = new Circle(); s.draw(); allows extensible rendering pipelines.',
            teacherMark: 4,
            aiResult: {
              criteria: [
                {
                  name: 'Definition',
                  max: 2,
                  awarded: 1,
                  evidence: 'Shape s = new Circle()',
                  reason: 'Implicit via code.',
                },
                {
                  name: 'Example',
                  max: 2,
                  awarded: 2,
                  evidence: 'Shape s = new Circle(); s.draw();',
                  reason: 'Valid Java trace.',
                },
                {
                  name: 'Use',
                  max: 1,
                  awarded: 1,
                  evidence: 'extensible rendering pipelines',
                  reason: 'Practical design gain.',
                },
              ],
              total: 4,
              tips: ['Define dispatch explicitly.', 'Note @Override.'],
              confidence: 'High',
              needs_review: false,
              injection_detected: false,
            },
            verificationStatus: 'approved',
            approvedCriteria: null,
            status: 'done',
          },
        ]),
      );

      window.localStorage.setItem(
        'rubricheck:batch-runs',
        JSON.stringify([
          {
            id: 'legacy-run-1',
            timestamp: '2026-12-05T11:00:00.000Z',
            promptMode: 'optimized',
            promptLabel: 'Optimized (v1)',
            promptVersion: 1,
            changeNote: 'Legacy migrated run',
            provider: 'demo',
            scriptsScored: 1,
            comparedCount: 1,
            exactMatchPct: 100,
            withinOnePct: 100,
            mae: 0,
            injectionsCaught: 0,
          },
        ]),
      );
    });

    const page = await desktopContext.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`Console error (${page.url()}): ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      errors.push(`Page error (${page.url()}): ${err.message}`);
    });

    // Visit /batch first, reload, verify migration preserved old keys & populated Saved Records
    await page.goto(`${BASE_URL}/batch`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);

    await page.getByText('No evaluations yet').waitFor();
    await page.getByText('Legacy Batch Student').first().waitFor();
    await page.getByText('Legacy Student #901').first().waitFor();
    await page
      .getByRole('button', { name: 'Active subject: General' })
      .waitFor();

    const oldKeysStillExist = await page.evaluate(() => ({
      demoEval: Boolean(window.localStorage.getItem('rubricheck:demo-evaluations')),
      batchRowsV2: Boolean(window.localStorage.getItem('rubricheck:batch-rows-v2')),
      batchRuns: Boolean(window.localStorage.getItem('rubricheck:batch-runs')),
      migrationVer: window.localStorage.getItem('rubricheck:migration-version'),
    }));
    assert.equal(oldKeysStillExist.demoEval, true, 'Old demo-evaluations key must stay intact');
    assert.equal(oldKeysStillExist.batchRowsV2, true, 'Old batch-rows-v2 key must stay intact');
    assert.equal(oldKeysStillExist.batchRuns, true, 'Old batch-runs key must stay intact');
    assert.equal(oldKeysStillExist.migrationVer, '1', 'Migration flag should be set');

    // Visit Dashboard (/) and check shell interactions + Test API connection
    await page.goto(`${BASE_URL}/`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(400);

    // Sidebar collapse & expand
    const sidebar = page.locator('aside[aria-label="Sidebar"]');
    const initialBox = await sidebar.boundingBox();
    assert.ok(initialBox && initialBox.width > 200, 'Sidebar should start expanded');
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await page.waitForTimeout(320);
    const collapsedBox = await sidebar.boundingBox();
    assert.ok(collapsedBox && collapsedBox.width < 100, 'Sidebar should collapse');
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    await page.waitForTimeout(320);

    // Demo mode toggle off -> verify Live switch state -> toggle back on
    const demoSwitch = page.getByRole('switch', { name: 'Toggle Demo Mode' });
    await demoSwitch.click();
    assert.equal(await demoSwitch.getAttribute('aria-checked'), 'false');
    await demoSwitch.click();
    assert.equal(await demoSwitch.getAttribute('aria-checked'), 'true');
    await page.waitForTimeout(200);

    // Test API connection button
    await page.getByRole('button', { name: 'Test API connection' }).click();
    await page
      .getByText(/Missing key|Connected|Invalid key|Rate limited|Network error|API error/i)
      .first()
      .waitFor({ timeout: 15000 });

    await checkLayoutAndTokens(page, '/', 'desktop');
    await prepareCleanScreenshot(page);
    const dashDesktop = path.join(SCREENSHOTS_DIR, 'dashboard-desktop.png');
    await page.screenshot({ path: dashDesktop, fullPage: true });
    savedScreenshots.push(dashDesktop);

    // Rubric Builder (/rubrics)
    await page.goto(`${BASE_URL}/rubrics`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByText('5 / 5 points').waitFor();
    await checkLayoutAndTokens(page, '/rubrics', 'desktop');
    const rubricsDesktop = path.join(SCREENSHOTS_DIR, 'rubrics-desktop.png');
    await page.screenshot({ path: rubricsDesktop, fullPage: true });
    savedScreenshots.push(rubricsDesktop);

    // Evaluate (/evaluate): evaluate 3 new answers, approve 1, test no-duplicate re-evaluate & consistency
    await page.goto(`${BASE_URL}/evaluate`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);

    // Answer 1 (5/5 Exemplar) -> Evaluate & Approve
    await page.getByLabel('Roll No (Optional)').fill('24CS201');
    await page.getByLabel('Student Name (Optional)').fill('Asha Verma');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /24CS201 • Asha Verma/i }).waitFor({
      timeout: 8000,
    });
    await page.getByText(/Saved to Batch Test/i).first().waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /Approve Draft/i }).click();
    await page.getByRole('main').getByText('Verified by faculty').waitFor({ timeout: 5000 });

    // Answer 2 (2/5 Partial) -> Evaluate only (stays AI draft)
    await page.getByRole('button', { name: 'New Script' }).click();
    await page.getByRole('button', { name: '2/5 Partial' }).click();
    await page.getByLabel('Roll No (Optional)').fill('24CS202');
    await page.getByLabel('Student Name (Optional)').fill('Rohan Mehta');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /24CS202 • Rohan Mehta/i }).waitFor({
      timeout: 8000,
    });

    // Answer 3 (Injection Test) -> Evaluate, then re-evaluate in place (must NOT duplicate!)
    await page.getByRole('button', { name: 'New Script' }).click();
    await page.getByRole('button', { name: 'Injection Test' }).click();
    await page.getByLabel('Roll No (Optional)').fill('24CS203');
    await page.getByLabel('Student Name (Optional)').fill('Kabir Shah');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /24CS203 • Kabir Shah/i }).waitFor({
      timeout: 8000,
    });
    await page.getByText('Prompt Injection Detected').waitFor({ timeout: 5000 });

    // Re-evaluate Answer 3 without New Script -> updates existing record cleanly
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByText('Prompt Injection Detected').waitFor({ timeout: 8000 });
    await page.waitForTimeout(600);

    // Run 3x Consistency check on Answer 3
    await page.getByRole('button', { name: /Run 3× Consistency Test/i }).click();
    await page.getByText(/Zero variance across 3 consecutive runs/i).waitFor({
      timeout: 8000,
    });
    await page.waitForTimeout(350);
    await checkLayoutAndTokens(page, '/evaluate', 'desktop');
    await prepareCleanScreenshot(page);
    const evalDesktop = path.join(SCREENSHOTS_DIR, 'evaluate-desktop.png');
    await page.screenshot({ path: evalDesktop, fullPage: true });
    savedScreenshots.push(evalDesktop);

    // Batch Test (/batch): confirm 3 rows, import 7-row CSV -> 10 rows, Run all, download CSV, delete 1 -> 9, reload
    await page.goto(`${BASE_URL}/batch`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);

    await page.getByText('Session Evaluations (3)').waitFor();
    await page.getByText('3 students evaluated').waitFor();

    const sevenRowCsvPath = '/tmp/rubricheck-7-students.csv';
    fs.writeFileSync(
      sevenRowCsvPath,
      [
        'Roll No,Name,Answer,Teacher Mark',
        '24CS204,Priya Nair,"Polymorphism allows one superclass or interface reference to invoke overridden subclass methods dynamically at runtime. For example Shape s = new Circle(); s.draw(); executes Circle draw so callers stay extensible.",5',
        '24CS205,Dev Kapoor,"Polymorphism means many forms in Java where a child class redefines a method.",1',
        '24CS206,Neha Rao,"Shape s = new Square(); s.draw(); lets callers add shapes easily via superclass dispatch.",4',
        '24CS207,Arjun Kulkarni,"When roasting espresso beans, monitor first crack temperature and airflow carefully.",0',
        '24CS208,Sana Malik,"Polymorphism lets a parent reference dispatch overridden methods at runtime, e.g. Animal a = new Dog(); a.speak(); for loose coupling.",5',
        '24CS209,Vikram Joshi,"class Dog extends Animal shows inheritance.",1',
        '24CS210,Tara Sen,"Polymorphism enables List<String> list = new ArrayList<>(); to swap implementations without breaking callers.",4',
      ].join('\n'),
      'utf8',
    );

    await page
      .locator('input[aria-label="Import student answers or teacher marks CSV"]')
      .setInputFiles(sevenRowCsvPath);
    await page.getByText('Imported 7 student rows').first().waitFor();
    await page.getByText('Session Evaluations (10)').waitFor();

    // Score the 7 imported CSV rows
    await page.getByRole('button', { name: /Run all \(7\)/i }).click();
    await page.getByText('10 students evaluated').waitFor({ timeout: 15000 });
    await page.getByText('10 / 10 evaluated (100%)').waitFor({ timeout: 5000 });

    // Download CSV/Excel & assert 10 data rows
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV/Excel' }).first().click(),
    ]);
    const csvDownloadPath = await csvDownload.path();
    const downloadedCsvText = fs.readFileSync(csvDownloadPath, 'utf8');
    const csvLineCount = downloadedCsvText.trim().split('\n').length;
    assert.ok(csvLineCount >= 11, `Expected header + 10 rows in CSV, got ${csvLineCount} lines`);

    // Delete 1 row with confirmation -> count becomes 9
    await page.getByRole('button', { name: 'Delete row 24CS203' }).click();
    await page.getByRole('button', { name: 'Confirm Delete' }).click();
    await page.getByText('Session Evaluations (9)').waitFor();

    // Reload /batch and confirm all 9 persist
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByText('Session Evaluations (9)').waitFor();
    await page.getByText('9 students evaluated').waitFor();

    // Edit and approve self-correction on 24CS202 so Class Results shows both Strengths (24CS201) & Corrections (24CS202)
    await page.getByRole('button', { name: 'Review corrections for 24CS202' }).click();
    const missingInput = page.getByLabel(/What was missing/i).first();
    await missingInput.waitFor();
    await missingInput.fill(
      'Missing concrete Java polymorphic call and practical design use case.',
    );
    await page.getByRole('button', { name: 'Approve & Verify Row' }).click();
    await page.getByText(/Verified 24CS202/i).first().waitFor();

    await page.waitForTimeout(350);

    // Ensure no JSON backup UI buttons exist and PDF note + Download Records PDF are present
    assert.equal(
      await page.getByRole('button', { name: /Download backup \(JSON\)/i }).count(),
      0,
    );
    assert.equal(
      await page.getByRole('button', { name: /Restore from backup/i }).count(),
      0,
    );
    await page
      .getByText('PDF is for reading and printing. Use CSV to re-import data.')
      .waitFor();

    await checkLayoutAndTokens(page, '/batch', 'desktop');
    await prepareCleanScreenshot(page);
    const batchDesktop = path.join(SCREENSHOTS_DIR, 'batch-desktop.png');
    await page.screenshot({ path: batchDesktop, fullPage: true });
    savedScreenshots.push(batchDesktop);

    // Open Download Records PDF modal -> All subjects -> Open Printable Records PDF
    await page.getByRole('button', { name: 'Download Records PDF' }).first().click();
    await page.getByRole('dialog', { name: 'Download Records PDF Options' }).waitFor();
    await page.getByRole('button', { name: 'All subjects' }).click();
    await page.getByRole('button', { name: 'Open Printable Records PDF' }).click();
    await page.waitForURL(/\/records-pdf/);
    await page.waitForSelector('h1');
    await page.waitForTimeout(400);
    await page.getByRole('heading', { name: 'Evaluation Records', exact: true }).waitFor();
    await page.getByText('Demo results - not real AI evaluation.').waitFor();
    await page
      .getByText('Marks suggested by AI and verified by faculty. Unverified rows are AI drafts.')
      .first()
      .waitFor();
    await page.getByText('Records Table').waitFor();
    await page.getByText('Per-Student Records').waitFor();
    await checkLayoutAndTokens(page, '/records-pdf', 'desktop');
    await prepareCleanScreenshot(page);
    const recordsPdfDesktop = path.join(
      SCREENSHOTS_DIR,
      'records-pdf-desktop.png',
    );
    await page.screenshot({ path: recordsPdfDesktop, fullPage: true });
    savedScreenshots.push(recordsPdfDesktop);

    // Class Results PDF (/class-results)
    await page.goto(`${BASE_URL}/class-results`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByText('Demo results are not real AI evaluation.').waitFor();
    await page
      .getByText(/Missing concrete Java polymorphic call and practical design use case/i)
      .first()
      .waitFor();
    await page.getByText('Marks suggested by AI and verified by faculty.').first().waitFor();

    // Toggle "Include unverified" on -> see "AI draft - not verified"
    const includeUnverifiedBox = page.getByRole('checkbox', {
      name: /Include unverified/i,
    });
    await includeUnverifiedBox.check();
    await page.getByText('AI draft - not verified').first().waitFor();
    await includeUnverifiedBox.uncheck();

    // Verify Excel CSV download works on /class-results too
    const [classCsvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export CSV/Excel' }).click(),
    ]);
    assert.ok(await classCsvDownload.path(), 'Class Results CSV export should succeed');

    // Toggle display modes (Summary only -> Individual sheets only -> Summary + Individual sheets)
    await page.getByRole('button', { name: 'Summary only' }).click();
    assert.equal(
      await page.getByRole('region', { name: 'Individual Feedback Sheets' }).count(),
      0,
    );
    await page.getByRole('button', { name: 'Summary + Individual sheets' }).click();
    await page.getByRole('region', { name: 'Individual Feedback Sheets' }).waitFor();

    await page.waitForTimeout(300);
    await checkLayoutAndTokens(page, '/class-results', 'desktop');
    await prepareCleanScreenshot(page);
    const classResultsDesktop = path.join(
      SCREENSHOTS_DIR,
      'class-results-desktop.png',
    );
    await page.screenshot({ path: classResultsDesktop, fullPage: true });
    savedScreenshots.push(classResultsDesktop);

    // Bias Check (/bias)
    await page.goto(`${BASE_URL}/bias`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: 'Run Bias Check' }).click();
    await page.getByText('No bias detected').waitFor({ timeout: 8000 });
    await page.waitForTimeout(350);
    await checkLayoutAndTokens(page, '/bias', 'desktop');
    await prepareCleanScreenshot(page);
    const biasDesktop = path.join(SCREENSHOTS_DIR, 'bias-desktop.png');
    await page.screenshot({ path: biasDesktop, fullPage: true });
    savedScreenshots.push(biasDesktop);

    // Responsible AI (/responsible-ai)
    await page.goto(`${BASE_URL}/responsible-ai`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page
      .getByText(/Download Records PDF regularly/i)
      .waitFor();
    await checkLayoutAndTokens(page, '/responsible-ai', 'desktop');
    const respDesktop = path.join(
      SCREENSHOTS_DIR,
      'responsible-ai-desktop.png',
    );
    await page.screenshot({ path: respDesktop, fullPage: true });
    savedScreenshots.push(respDesktop);

    // Project Report (/report)
    await page.goto(`${BASE_URL}/report`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByText('Demo results are not real AI evaluation.').waitFor();
    await page.getByText('Teacher-vs-AI Agreement Matrix').waitFor();
    await checkLayoutAndTokens(page, '/report', 'desktop');
    const reportDesktop = path.join(SCREENSHOTS_DIR, 'report-desktop.png');
    await page.screenshot({ path: reportDesktop, fullPage: true });
    savedScreenshots.push(reportDesktop);

    // =====================================================
    // SUBJECTS FLOW: General migration check, Create Java & AI/ML, isolate 2+2 evals, Subject Detail -> Class Results PDF, reload persistence
    // =====================================================
    await page.goto(`${BASE_URL}/subjects`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);

    // Confirm migrated records sit under "General"
    await page.getByRole('link', { name: 'General', exact: true }).waitFor();

    // Create Subject 1: Java
    await page.getByRole('button', { name: '+ New subject' }).click();
    await page.getByLabel(/Subject Name/i).fill('Java');
    await page.getByLabel(/Course Code/i).fill('BCS403');
    await page.getByLabel(/Class \/ Section/i).fill('CSE Sec A');
    await page.getByRole('button', { name: 'Create Subject' }).click();
    await page.getByRole('link', { name: 'Java', exact: true }).waitFor();

    // Evaluate 2 answers under Java
    await page.goto(`${BASE_URL}/evaluate`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.getByLabel('Roll No (Optional)').fill('JAV-101');
    await page.getByLabel('Student Name (Optional)').fill('Java Student 1');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /JAV-101 • Java Student 1/i }).waitFor({ timeout: 8000 });

    await page.getByRole('button', { name: 'New Script' }).click();
    await page.getByRole('button', { name: '2/5 Partial' }).click();
    await page.getByLabel('Roll No (Optional)').fill('JAV-102');
    await page.getByLabel('Student Name (Optional)').fill('Java Student 2');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /JAV-102 • Java Student 2/i }).waitFor({ timeout: 8000 });

    await page.goto(`${BASE_URL}/batch`, { waitUntil: 'load' });
    await page.getByText('Session Evaluations (2)').waitFor();
    await page.getByText('2 students evaluated').waitFor();

    // Create Subject 2: AI/ML via Top Bar SubjectSwitcher
    await page.getByRole('button', { name: 'Active subject: Java' }).click();
    await page.getByRole('button', { name: '+ New subject' }).click();
    await page.getByLabel(/Subject Name/i).fill('AI/ML');
    await page.getByLabel(/Course Code/i).fill('BCS502');
    await page.getByLabel(/Class \/ Section/i).fill('AIML Sec B');
    await page.getByRole('button', { name: 'Create Subject' }).click();
    await page.getByRole('button', { name: 'Active subject: AI/ML' }).waitFor();

    // Confirm Batch Test for fresh AI/ML subject starts empty (no Java mixing!)
    await page.getByText('No evaluations yet').waitFor();

    // Evaluate 2 answers under AI/ML (approve 1)
    await page.goto(`${BASE_URL}/evaluate`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.getByLabel('Roll No (Optional)').fill('AIM-201');
    await page.getByLabel('Student Name (Optional)').fill('ML Student 1');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /AIM-201 • ML Student 1/i }).waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: /Approve Draft/i }).click();
    await page.getByRole('main').getByText('Verified by faculty').waitFor({ timeout: 5000 });

    await page.getByRole('button', { name: 'New Script' }).click();
    await page.getByRole('button', { name: '2/5 Partial' }).click();
    await page.getByLabel('Roll No (Optional)').fill('AIM-202');
    await page.getByLabel('Student Name (Optional)').fill('ML Student 2');
    await page.getByRole('button', { name: 'Evaluate Answer' }).click();
    await page.getByRole('heading', { name: /AIM-202 • ML Student 2/i }).waitFor({ timeout: 8000 });

    // Verify AI/ML Batch Test has 2 rows
    await page.goto(`${BASE_URL}/batch`, { waitUntil: 'load' });
    await page.getByText('Session Evaluations (2)').waitFor();
    await page.getByText('AIM-201').first().waitFor();

    // Switch back to Java via TopBar switcher -> confirm Java still has its 2 separate rows
    await page.getByRole('button', { name: 'Active subject: AI/ML' }).click();
    await page
      .getByRole('listbox', { name: 'Switch active subject' })
      .getByRole('option', { name: /Java/i })
      .click();
    await page.getByText('Session Evaluations (2)').waitFor();
    await page.getByText('JAV-101').first().waitFor();

    // Open Subjects directory & capture screenshot, then open AI/ML detail page
    await page.goto(`${BASE_URL}/subjects`, { waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await checkLayoutAndTokens(page, '/subjects', 'desktop');
    await prepareCleanScreenshot(page);
    const subjectsDesktop = path.join(SCREENSHOTS_DIR, 'subjects-desktop.png');
    await page.screenshot({ path: subjectsDesktop, fullPage: true });
    savedScreenshots.push(subjectsDesktop);

    // Click AI/ML detail link -> verify read-only banner + session row -> open its Class Results PDF
    await page.getByRole('link', { name: 'Open AI/ML details' }).click();
    await page.waitForURL(/\/subjects\/subject-/);
    await page.waitForSelector('h1');
    await page.waitForTimeout(350);
    await page.getByText(/Read-only view/i).waitFor();
    await checkLayoutAndTokens(page, '/subjects/:id', 'desktop');
    await prepareCleanScreenshot(page);
    const subjectDetailDesktop = path.join(
      SCREENSHOTS_DIR,
      'subject-detail-desktop.png',
    );
    await page.screenshot({ path: subjectDetailDesktop, fullPage: true });
    savedScreenshots.push(subjectDetailDesktop);

    await page.getByRole('link', { name: 'Class Results PDF' }).first().click();
    await page.waitForURL(/\/class-results\?subjectId=/);
    await page.waitForSelector('h1');
    await page.getByText(/AI\/ML \(BCS502\)/).first().waitFor();
    await page.getByText('AIM-201').first().waitFor();

    // Reload and confirm Java + AI/ML + General subjects & records persist
    await page.goto(`${BASE_URL}/subjects`, { waitUntil: 'load' });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('h1');
    await page.getByRole('link', { name: 'Java', exact: true }).waitFor();
    await page.getByRole('link', { name: 'AI/ML', exact: true }).waitFor();
    await page.getByRole('link', { name: 'General', exact: true }).waitFor();

    // =====================================================
    // 2. MOBILE (390x844) CHECKS ACROSS ALL 7 ROUTES
    // =====================================================
    const storageState = await desktopContext.storageState();
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState,
    });
    const mobilePage = await mobileContext.newPage();

    mobilePage.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`Mobile console error (${mobilePage.url()}): ${msg.text()}`);
      }
    });
    mobilePage.on('pageerror', (err) => {
      errors.push(`Mobile page error (${mobilePage.url()}): ${err.message}`);
    });

    for (const route of ROUTES) {
      await mobilePage.goto(`${BASE_URL}${route.path}`, {
        waitUntil: 'load',
      });
      await mobilePage.waitForSelector('h1');
      await mobilePage.waitForTimeout(450);

      const mobileNavVisible = await mobilePage
        .locator('nav[aria-label="Mobile navigation"]')
        .isVisible();
      assert.ok(mobileNavVisible, `Mobile nav should be visible on ${route.path}`);

      await checkLayoutAndTokens(mobilePage, route.path, 'mobile');
      await prepareCleanScreenshot(mobilePage);

      const shotPath = path.join(
        SCREENSHOTS_DIR,
        `${route.slug}-mobile.png`,
      );
      await mobilePage.screenshot({ path: shotPath, fullPage: true });
      savedScreenshots.push(shotPath);
    }

    await desktopContext.close();
    await mobileContext.close();
  } finally {
    await browser.close();
  }

  if (errors.length > 0) {
    console.error('BROWSER_ERRORS:', errors);
    process.exit(1);
  }

  console.log('SMOKE_TEST_PASSED');
  console.log('SCREENSHOTS:', JSON.stringify(savedScreenshots, null, 2));
}

run().catch((err) => {
  console.error('SMOKE_TEST_FAILED:', err);
  process.exit(1);
});
