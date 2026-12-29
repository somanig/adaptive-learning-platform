import { test, expect } from '@playwright/test';

const workspaces = ['Student', 'Parent', 'Reviewer', 'Admin'];

test('production Node server returns student-safe P6 questions as JSON', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  const response = await request.get('/api/question-bank/public?cohort=P6_Standard&limit=1');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/json');
  const payload = await response.json();
  expect(payload.items).toHaveLength(1);
  expect(payload.items[0].cohort).toBe('P6_Standard');
  const serialized = JSON.stringify(payload);
  for (const forbidden of ['canonicalAnswer', 'acceptedEquivalents', 'correctOptionIds', 'evaluator', 'workedSolution', 'simulatedTutorNote', 'isCorrect']) {
    expect(serialized).not.toContain(`"${forbidden}"`);
  }
});


test.describe('workspace navigation smoke checks', () => {
  test('desktop: all four workspaces can be selected and render content', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Workspace selector' });
    await expect(navigation).toBeVisible();

    for (const workspace of workspaces) {
      const button = navigation.getByRole('button', { name: workspace, exact: true });
      await expect(button).toBeVisible();
      await button.click();
      await expect(button).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('main')).toBeVisible();
      expect((await page.locator('main').innerText()).trim().length).toBeGreaterThan(0);
    }

    expect(pageErrors, 'The app should not throw uncaught browser errors while switching workspaces').toEqual([]);
  });

  test('mobile: workspace menu opens and all four workspaces remain reachable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuToggle = page.getByRole('button', { name: 'Toggle workspace menu' });
    await expect(menuToggle).toBeVisible();
    await menuToggle.click();

    const navigation = page.getByRole('navigation', { name: 'Mobile workspace selector' });
    await expect(navigation).toBeVisible();

    for (const workspace of workspaces) {
      const button = navigation.getByRole('button', { name: workspace, exact: true });
      await button.click();
      await expect(navigation).toBeHidden();

      // The mobile menu unmounts when closed, so reopen it before checking
      // the selected workspace's aria-current state.
      await menuToggle.click();
      await expect(navigation).toBeVisible();
      await expect(
        navigation.getByRole('button', { name: workspace, exact: true }),
      ).toHaveAttribute('aria-current', 'page');
    }

    await expect(page.locator('main')).toBeVisible();
  });
});


test('server delivers P5 and P6 student-safe questions with only L0-L3 hints', async ({ request }) => {
  const forbiddenKeys = [
    'canonicalAnswer',
    'acceptedEquivalents',
    'correctOptionIds',
    'evaluator',
    'workedSolution',
    'simulatedTutorNote',
    'L4',
  ];

  for (const cohort of ['P5_Standard', 'P6_Standard']) {
    const response = await request.get(
      `/api/question-bank/public?cohort=${cohort}&purpose=guided_practice&limit=10`,
    );
    expect(response.status()).toBe(200);
    const payload = await response.json();
    expect(payload.ok).toBe(true);
    expect(payload.items.length).toBeGreaterThan(0);
    for (const question of payload.items) {
      expect(question.cohort).toBe(cohort);
      expect(Object.keys(question.hintsSafe).sort()).toEqual(['L0', 'L1', 'L2', 'L3']);
      for (const option of question.optionsPublic ?? []) {
        expect(Object.keys(option).sort()).toEqual(['id', 'label']);
      }
      const serialized = JSON.stringify(question);
      for (const key of forbiddenKeys) expect(serialized).not.toContain(key);
    }
  }

  const evaluation = await request.post('/api/question-bank/evaluate', {
    data: { questionId: 'p1_nb_i1', rawInput: '2', isSkipped: false },
  });
  expect(evaluation.status()).toBe(401);
});

test.describe('student learning journey and session recovery', () => {
  test('student resumes the exact guided question and draft, then continues through independent, transfer and retention stages', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P1', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Number Bonds to 10', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) {
      await showNextStep.click();
    }

    await page.getByRole('button', { name: 'Try guided practice' }).click();
    const questionStem = 'Which number pairs with 4 to make 10?';
    await expect(page.getByText(questionStem, { exact: true })).toBeVisible();

    const answerInput = page.getByLabel('Your numeric answer');
    await answerInput.fill('6');
    await page.getByRole('button', { name: 'Pause & save' }).click();

    await page.getByRole('tablist', { name: 'Student workspace views' })
      .getByRole('tab', { name: 'Home', exact: true }).click();
    const continueButton = page.getByRole('button', { name: 'Continue', exact: true }).first();
    await expect(continueButton).toBeVisible();
    await continueButton.click();

    await expect(page.getByText(questionStem, { exact: true })).toBeVisible();
    await expect(page.getByLabel('Your numeric answer')).toHaveValue('6');

    // Skip is intentionally neutral; the browser journey does not depend on a live answer-evaluation service.
    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const tryOnYourOwn = page.locator('form').getByRole('button', { name: 'Try on your own' });
    await expect(tryOnYourOwn).toBeVisible();
    await tryOnYourOwn.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const tryTransfer = page.locator('form').getByRole('button', { name: 'Try a new challenge' });
    await expect(tryTransfer).toBeVisible();
    await tryTransfer.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    const revisit = page.locator('form').getByRole('button', { name: 'Quick revisit' });
    await expect(revisit).toBeVisible();
    await revisit.click();

    await page.locator('form').getByRole('button', { name: 'Not sure yet — skip for now' }).click();
    await page.locator('form').getByRole('button', { name: 'See session summary' }).click();
    await expect(page.getByRole('heading', { name: 'Here is what you explored' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to my learning plan' }).click();
    await expect(page.getByRole('button', { name: 'Start activity' })).toBeVisible();
  });
});


test.describe('generated P6 Standard question-bank delivery', () => {
  test('Percentage increase and decrease opens a real Guided Practice question instead of the preparing empty state', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P6', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Percentage increase and decrease', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) {
      await showNextStep.click();
    }

    await page.getByRole('button', { name: 'Try guided practice' }).click();
    await expect(page.getByText(/Practice questions for this topic are being prepared/i)).toHaveCount(0);
    const practiceForm = page.locator('form:visible').first();
    await expect(practiceForm).toBeVisible();
    expect((await practiceForm.innerText()).trim().length).toBeGreaterThan(30);
  });
});



test.describe('P5 Standard question-bank delivery', () => {
  test('Bar Models for Fraction Word Problems opens a real P5 Guided Practice question', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P5', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Bar Models for Fraction Word Problems', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) {
      await showNextStep.click();
    }

    await page.getByRole('button', { name: 'Try guided practice' }).click();
    await expect(page.getByText(
      'Ben used 3/7 of his savings and had $32 left. How much did he have at first?',
      { exact: true },
    )).toBeVisible();
    await expect(page.getByText(/Practice questions for this topic are being prepared/i)).toHaveCount(0);
  });
});

test.describe('diagnostic to provisional SLP and next activity', () => {
  test('fresh synthetic learner completes diagnostic, records non-independent evidence and receives an evidence-led next activity', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();

    await page.locator('select').first().selectOption('demo_mei_p3');
    await expect.poll(async () => page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      return state.selectedLearnerId;
    })).toBe('demo_mei_p3');

    // Reset this synthetic profile only, so the test proves the first diagnostic-to-SLP path.
    await page.evaluate(() => {
      const key = 'mwa_sg_math_demo_state_v2';
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const learner = state.learners?.find((item) => item.profileId === 'demo_mei_p3');
      if (!learner) throw new Error('Synthetic P3 learner was not found');
      learner.hasCompletedInitialSampling = false;
      learner.progress = {};
      learner.attempts = [];
      learner.studentResponses = [];
      learner.responseEvents = [];
      learner.evaluationResults = [];
      learner.evidenceRecords = [];
      learner.evidenceInterpretations = [];
      state.pausedSessions = [];
      localStorage.setItem(key, JSON.stringify(state));
    });
    // Register before reload so no earlier preload can cache remote question data.
    await page.route('**/api/question-bank/public**', (route) => route.abort());
    await page.reload();

    await expect(page.getByRole('button', { name: 'Try warm-up questions' })).toBeVisible();

    // The answer evaluator below is a test fixture; neither service is live.
    let evaluationCalls = 0;
    await page.route('**/api/question-bank/evaluate', async (route) => {
      const request = route.request().postDataJSON();
      evaluationCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          outcome: 'correct',
          verified: true,
          score: 1,
          normalizedValue: request.rawInput,
          feedback: 'Correct — synthetic evaluation fixture.',
          misconceptionCode: '',
          tutorNote: 'The response is recorded for this synthetic test.',
          workingSummary: 'A synthetic diagnostic response was evaluated.',
          keyTakeaway: 'Diagnostic evidence remains provisional.',
          correctOptionId: null,
          evaluatorVersion: 'synthetic-e2e-fixture-v1',
          source: 'injected_store',
        }),
      });
    });

    await page.getByRole('button', { name: 'Try warm-up questions' }).click();
    await expect(page.locator('form:visible').first()).toBeVisible();

    for (let index = 0; index < 8; index += 1) {
      const form = page.locator('form:visible').first();
      if (await page.locator('form:visible').count() === 0) break;

      // Use stable locators and retry briefly across React question transitions.
      // A locator containing :visible can become stale between isVisible() and fill().
      const numericInput = form.locator('#diag-input');
      const fractionNumerator = form.locator('#diag-num');
      const fractionDenominator = form.locator('#diag-den');
      const genericInputs = form.locator('input:not([type="hidden"])');
      const tryFill = async (locator, value) => {
        try {
          await locator.waitFor({ state: 'visible', timeout: 2000 });
          await locator.fill(value, { timeout: 2000 });
          return true;
        } catch {
          return false;
        }
      };

      let answered = await tryFill(numericInput, '1');
      if (!answered && await tryFill(fractionNumerator, '1')) {
        answered = await tryFill(fractionDenominator, '2');
      }
      // Some supported diagnostic formats render one generic input rather than
      // the dedicated numeric/fraction IDs. Use it only when unambiguous.
      if (!answered && await genericInputs.count() === 1) {
        answered = await tryFill(genericInputs.first(), '1');
      }
      if (!answered) {
        // The diagnostic may finish between the initial form count and this fallback.
        if (await page.locator('form:visible').count() === 0) break;

        const optionButtons = form.locator('button[type="button"]');
        if (await optionButtons.count()) {
          await optionButtons.first().click();
        } else {
          // Unsupported formats can be skipped without treating missing evidence as failure.
          const skipButton = form.getByRole('button', { name: /Not sure yet.*skip for now/i });
          try {
            await skipButton.waitFor({ state: 'visible', timeout: 1_000 });
          } catch {
            if (await page.locator('form:visible').count() === 0) break;
            throw new Error('Diagnostic question has no answer control or visible skip action.');
          }
          await skipButton.click();
          continue;
        }
      }

      // React can complete the diagnostic while an answer control is being resolved.
      if (await page.locator('form:visible').count() === 0) break;
      await form.getByRole('button', { name: /Continue|Finish & start learning/ }).click();
    }

    await expect(page.locator('form:visible')).toHaveCount(0);
    await page.getByRole('tablist', { name: 'Student workspace views' })
      .getByRole('tab', { name: 'Home', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Try warm-up questions' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start activity' })).toBeVisible();
    expect(evaluationCalls).toBeGreaterThan(0);

    await expect.poll(async () => page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === 'demo_mei_p3');
      return learner?.attempts?.filter((attempt) => attempt.mode === 'diagnostic').length ?? 0;
    })).toBeGreaterThan(0);

    const state = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}'),
    );
    const learner = state.learners.find((item) => item.profileId === 'demo_mei_p3');
    expect(learner.hasCompletedInitialSampling).toBe(true);

    const diagnosticAttempts = learner.attempts.filter((attempt) => attempt.mode === 'diagnostic');
    expect(diagnosticAttempts.length).toBeGreaterThan(0);
    expect(diagnosticAttempts.every((attempt) => attempt.correct === true)).toBe(true);
    expect(diagnosticAttempts.every((attempt) => attempt.independenceFlag === false)).toBe(true);

    const sampledProgress = Object.values(learner.progress).filter((progress) => progress.attempts > 0);
    expect(sampledProgress.length).toBeGreaterThan(0);
    expect(sampledProgress.every((progress) => progress.status === 'evidence_gathering')).toBe(true);
    expect(sampledProgress.every((progress) => progress.guidedTotal === 0)).toBe(true);
    expect(sampledProgress.every((progress) => progress.guidedCorrect === 0)).toBe(true);
    expect(sampledProgress.every((progress) => progress.independentTotal === 0)).toBe(true);

    const recommendationHeadline = await page.locator('h1').first().innerText();
    // The evidence-led pipeline bridges the sampled P3 objective through its uncertain P2 prerequisite.
    expect(recommendationHeadline).toBe('Quick warm-up: Equal Parts of a Whole');
    const recommendedTitle = 'Equal Parts of a Whole';
    const recommendedObjectiveId = 'p2_fraction_parts';
    expect(learner.progress[recommendedObjectiveId]?.status).toBe('evidence_gathering');

    await page.getByRole('button', { name: 'Start activity' }).click();
    await expect(page.getByRole('heading', { name: recommendedTitle, exact: true })).toBeVisible();
  });
});


test.describe('positive learning evidence and SLP update', () => {
  test('correct guided, independent, transfer and retention responses update their distinct evidence counters', async ({ page }) => {
    await page.route('**/api/question-bank/evaluate', async (route) => {
      const request = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          outcome: 'correct',
          verified: true,
          score: 1,
          normalizedValue: request.rawInput,
          feedback: 'Correct — synthetic positive-evidence fixture.',
          misconceptionCode: '',
          tutorNote: 'The synthetic response is recorded.',
          workingSummary: 'The response was evaluated by a test fixture.',
          keyTakeaway: 'Independent evidence is distinct from guided practice.',
          correctOptionId: null,
          evaluatorVersion: 'synthetic-positive-evidence-v1',
          source: 'injected_store',
        }),
      });
    });

    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();
    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P1', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Number Bonds to 10', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();

    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) await showNextStep.click();
    await page.getByRole('button', { name: 'Try guided practice' }).click();

    const learnerId = await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      return state.selectedLearnerId;
    });
    expect(learnerId).toBeTruthy();

    const objectiveId = 'p1_number_bonds_10';
    const expectedModes = ['guided', 'independent', 'transfer', 'retention'];
    const nextButtons = ['Try on your own', 'Try a new challenge', 'Quick revisit', 'See session summary'];

    for (let index = 0; index < expectedModes.length; index += 1) {
      const form = page.locator('form:visible').first();
      await expect(form).toBeVisible();

      const fractionNumerator = form.locator('#lesson-frac-num:visible');
      const numericInput = form.locator('#lesson-num-input:visible');
      if (await fractionNumerator.isVisible().catch(() => false)) {
        await fractionNumerator.fill('1');
        await form.locator('#lesson-frac-den:visible').fill('2');
      } else if (await numericInput.isVisible().catch(() => false)) {
        await numericInput.fill('1');
      } else {
        const option = form.locator('button[type="button"]').filter({
          hasNotText: /Not sure yet|Clear|Show clue/,
        }).first();
        await expect(option).toBeVisible();
        await option.click();
      }

      const submit = form.getByRole('button', { name: /Check answer|Submit answer/ });
      await submit.click();
      await expect(form.getByText('Nice work! Your answer matches the mathematics step.')).toBeVisible();

      const mode = expectedModes[index];
      await expect.poll(async () => page.evaluate(({ learnerId, objectiveId, mode }) => {
        const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
        const learner = state.learners?.find((item) => item.profileId === learnerId);
        return learner?.attempts?.filter((attempt) =>
          attempt.objectiveId === objectiveId && attempt.mode === mode && attempt.correct,
        ).length ?? 0;
      }, { learnerId, objectiveId, mode })).toBeGreaterThan(index === 0 ? 0 : 0);

      const attemptState = await page.evaluate(({ learnerId, objectiveId }) => {
        const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
        const learner = state.learners?.find((item) => item.profileId === learnerId);
        return learner?.progress?.[objectiveId] ?? null;
      }, { learnerId, objectiveId });
      expect(attemptState).toBeTruthy();

      if (mode === 'guided') {
        expect(attemptState.guidedCorrect).toBeGreaterThan(0);
        expect(attemptState.independentTotal).toBe(0);
      } else if (mode === 'independent') {
        expect(attemptState.independentCorrect).toBeGreaterThan(0);
        expect(attemptState.independentTotal).toBeGreaterThan(0);
      } else if (mode === 'transfer') {
        expect(attemptState.transferCorrect).toBeGreaterThan(0);
        expect(attemptState.status).toBe('demonstrated_independently');
        expect(attemptState.hasHistoricalDemonstration).toBe(true);
      } else {
        expect(attemptState.retentionCorrect).toBeGreaterThan(0);
        expect(attemptState.retentionTotal).toBeGreaterThan(0);
        expect(attemptState.status).toBe('demonstrated_independently');
        expect(attemptState.hasHistoricalDemonstration).toBe(true);
      }

      await form.getByRole('button', { name: nextButtons[index] }).click();
    }

    await expect(page.getByRole('heading', { name: 'Here is what you explored' })).toBeVisible();
    const finalProgress = await page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return {
        progress: learner?.progress?.[objectiveId],
        attempts: learner?.attempts?.filter((attempt) => attempt.objectiveId === objectiveId) ?? [],
      };
    }, { learnerId, objectiveId });

    expect(finalProgress.progress.guidedCorrect).toBeGreaterThan(0);
    expect(finalProgress.progress.independentCorrect).toBeGreaterThan(0);
    expect(finalProgress.progress.transferCorrect).toBeGreaterThan(0);
    expect(finalProgress.progress.retentionCorrect).toBeGreaterThan(0);
    expect(finalProgress.progress.independentTotal).toBeGreaterThan(0);
    expect(finalProgress.progress.transferTotal).toBeGreaterThan(0);
    expect(finalProgress.progress.retentionTotal).toBeGreaterThan(0);
    expect(finalProgress.progress.hasHistoricalDemonstration).toBe(true);
    expect(finalProgress.attempts.filter((attempt) => attempt.mode === 'guided').every((attempt) => attempt.independenceFlag === false)).toBe(true);
    expect(finalProgress.attempts.filter((attempt) => ['independent', 'transfer', 'retention'].includes(attempt.mode)).every((attempt) => attempt.independenceFlag === true)).toBe(true);
  });
});


test.describe('targeted misconception re-check propagation', () => {
  test('only a mapped correct independent response clears the matching synthetic SLP hypothesis', async ({ page }) => {
    const objectiveId = 'p1_number_bonds_10';
    const misconceptionCode = 'added_instead_of_part';

    await page.goto('/');
    const learnerId = await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      return state.selectedLearnerId;
    });
    expect(learnerId).toBeTruthy();

    // Seed one provisional hypothesis in a synthetic learner profile.
    // The page is reloaded so React bootstraps from this deterministic fixture.
    await page.evaluate(({ learnerId, objectiveId, misconceptionCode }) => {
      const key = 'mwa_sg_math_demo_state_v2';
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      if (!learner) throw new Error('Synthetic learner was not found');
      const previous = learner.progress?.[objectiveId] ?? {};
      learner.progress = {
        ...(learner.progress ?? {}),
        [objectiveId]: {
          objectiveId,
          status: 'evidence_gathering',
          attempts: 1,
          distinctEvidenceGroups: 1,
          guidedCorrect: 0,
          guidedTotal: 1,
          independentCorrect: 0,
          independentTotal: 0,
          transferCorrect: 0,
          transferTotal: 0,
          retentionCorrect: 0,
          retentionTotal: 0,
          skippedCount: 0,
          hintsUsed: 0,
          maxHintLevelUsed: 0,
          confidence: 'low',
          misconceptionTags: [misconceptionCode],
          criteria: {
            sufficientEvidence: false,
            independenceMet: false,
            varietyMet: false,
            coverageMet: false,
            consistencyMet: false,
            transferMet: false,
            noUnresolvedContradiction: false,
          },
          evidenceGroupIds: ['synthetic-seed-group'],
          hasHistoricalDemonstration: false,
          lastObservedAt: new Date().toISOString(),
          stateHistory: [],
          updatedAt: new Date().toISOString(),
          evidenceScore: 0,
          ...previous,
          misconceptionTags: [misconceptionCode],
        },
      };
      localStorage.setItem(key, JSON.stringify(state));
    }, { learnerId, objectiveId, misconceptionCode });
    await page.reload();

    let evaluationCalls = 0;
    const submittedCandidates = [];
    await page.route('**/api/question-bank/evaluate', async (route) => {
      const request = route.request().postDataJSON();
      evaluationCalls += 1;
      submittedCandidates.push(request.misconceptionCodesToRecheck ?? []);
      const isIndependentRecheck = evaluationCalls === 2;
      const returnsMatch = isIndependentRecheck &&
        (request.misconceptionCodesToRecheck ?? []).includes(misconceptionCode);

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          outcome: 'correct',
          verified: true,
          score: 1,
          normalizedValue: request.rawInput,
          feedback: 'Correct — synthetic targeted re-check fixture.',
          misconceptionCode: '',
          resolvedMisconceptionIndexes: returnsMatch ? [0] : [],
          tutorNote: 'The synthetic response is recorded.',
          workingSummary: 'The task was checked using a deterministic test fixture.',
          keyTakeaway: 'A hypothesis changes only after an eligible independent re-check.',
          correctOptionId: null,
          evaluatorVersion: 'synthetic-misconception-recheck-v1',
          source: 'injected_store',
        }),
      });
    });

    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();
    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P1', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Number Bonds to 10', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();
    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) await showNextStep.click();
    await page.getByRole('button', { name: 'Try guided practice' }).click();

    const answerAndSubmit = async () => {
      const form = page.locator('form:visible').first();
      await expect(form).toBeVisible();
      const numericInput = form.locator('#lesson-num-input:visible');
      const fractionNumerator = form.locator('#lesson-frac-num:visible');
      if (await numericInput.count()) {
        await numericInput.fill('6');
      } else if (await fractionNumerator.count()) {
        await fractionNumerator.fill('1');
        await form.locator('#lesson-frac-den:visible').fill('2');
      } else {
        const option = form.locator('button[type="button"]').filter({
          hasNotText: /Not sure yet|Clear|Show clue/,
        }).first();
        await expect(option).toBeVisible();
        await option.click();
      }
      await form.getByRole('button', { name: /Check answer|Submit answer/ }).click();
      await expect(form.getByText('Nice work! Your answer matches the mathematics step.')).toBeVisible();
    };

    await answerAndSubmit();
    // Wait for React's persisted learner-state effect before asserting the seeded hypothesis.
    await expect.poll(async () => page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId]?.misconceptionTags ?? [];
    }, { learnerId, objectiveId })).toContain(misconceptionCode);

    const afterGuided = await page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId] ?? null;
    }, { learnerId, objectiveId });
    expect(afterGuided.misconceptionTags).toContain(misconceptionCode);
    expect(afterGuided.independentTotal).toBe(0);

    await page.locator('form:visible').getByRole('button', { name: 'Try on your own' }).click();
    await answerAndSubmit();

    await expect.poll(async () => page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId]?.misconceptionTags ?? [];
    }, { learnerId, objectiveId })).toEqual([]);

    const finalProgress = await page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId] ?? null;
    }, { learnerId, objectiveId });

    expect(finalProgress.independentTotal).toBeGreaterThan(0);
    expect(finalProgress.independentCorrect).toBeGreaterThan(0);
    expect(finalProgress.criteria.noUnresolvedContradiction).toBe(true);
    expect(evaluationCalls).toBe(2);
    expect(submittedCandidates[0]).toContain(misconceptionCode);
    expect(submittedCandidates[1]).toContain(misconceptionCode);
  });
});


test.describe('parent learning-summary journey', () => {
  test('parent can inspect evidence-aware learning summary and pause or restore synthetic demo consent', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Parent', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Guardian Learning Summary', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Observed evidence map', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Consent & context controls', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Observed topic progress', exact: true })).toBeVisible();

    // The parent view must distinguish observed evidence from adaptive suggestions
    // and must not present a global learner score or peer ranking.
    await expect(page.getByText(/Separate from observed evidence/)).toBeVisible();
    await expect(page.getByText(/without grades, rankings, or raw confidence scores/)).toBeVisible();

    await expect(page.getByText(/Active/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Revoke', exact: true }).click();
    await expect(page.getByText('Revoked (paused)', { exact: false })).toBeVisible();

    await page.getByRole('button', { name: 'Restore', exact: true }).click();
    await expect(page.getByText(/Active/).first()).toBeVisible();
  });
});


test.describe('reviewer content-governance journey', () => {
  test('reviewer can inspect lifecycle safeguards and open question-bank controls', async ({ page }) => {
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: 'Workspace selector' });
    await navigation.getByRole('button', { name: 'Reviewer', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Curriculum Review & Authoring', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Official Source Registry', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Record lifecycle review decision', exact: true })).toBeVisible();
    await expect(page.getByText(/Author .* ≠ Approver rule applies in production governance/)).toBeVisible();

    const noApprovalClaim = page.getByRole('checkbox', { name: 'Verified no MOE approval claim' });
    await expect(noApprovalClaim).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Flag misconception wording for check' })).toBeVisible();

    const rationale = page.getByPlaceholder('Document hint clarity, evaluator accuracy, and synthetic content safety notes...');
    await rationale.fill('Synthetic reviewer journey: confirm wording and evaluator clarity.');
    await page.getByRole('button', { name: 'Save review decision', exact: true }).click();
    await expect(page.getByText('Decision logged to audit trail', { exact: true })).toBeVisible();

    await page.getByRole('tab', { name: 'Question bank admin' }).click();
    await expect(page.getByRole('heading', { name: 'Question Bank Control Centre', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Search question bank records' })).toBeVisible();
  });
});


test.describe('administrator governance and guardrail journey', () => {
  test('admin can inspect safe defaults, RBAC audit surfaces and live guardrail tester', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Admin', exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Platform Governance & Verification', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Objective coverage by level & pathway', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '9-step recommendation simulator', exact: true })).toBeVisible();

    await expect(page.getByRole('checkbox', { name: 'Disable student self-rating of mastery everywhere' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Show clear “Simulated AI / rule-based guidance” labels' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Show “Not MOE-approved or officially validated” disclaimer' })).toBeChecked();

    const sections = page.getByRole('tablist', { name: 'Administrator governance sections' });
    await sections.getByRole('tab', { name: 'RBAC & Audit Logs' }).click();
    await expect(page.getByRole('heading', { name: 'Role-based access directory', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Governance audit log', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /AI provenance log/ })).toBeVisible();

    await sections.getByRole('tab', { name: 'RTM & Gates (G1–G11)' }).click();
    await expect(page.getByText(/requirements traceability/i)).toBeVisible();

    await sections.getByRole('tab', { name: 'Live Guardrail Tester' }).click();
    await expect(page.getByText(/Answer-Leak Guard/)).toBeVisible();
    await expect(page.getByText(/Safety & PII Pre-Screen/)).toBeVisible();
  });
});


test.describe('private beta feedback capture', () => {
  test('tester can prepare a structured report without submitting personal data to the app', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Send feedback' }).click();
    const dialog = page.getByRole('dialog', { name: 'Help us improve the learning experience' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Please do not include real children's names/)).toBeVisible();

    await dialog.getByLabel('Feedback type').selectOption('Usability');
    await dialog.getByLabel('Screen / workspace').fill('Student learning');
    await dialog.getByLabel(/What happened/).fill('The next activity was not clear.');
    await dialog.getByLabel('Steps to reproduce').fill('Open the student workspace and complete the guided activity.');
    await dialog.getByLabel('What did you expect?').fill('A clear next step.');
    await dialog.getByLabel('What actually happened?').fill('I was unsure what to do next.');
    await dialog.getByRole('button', { name: 'Prepare feedback report' }).click();

    const report = dialog.getByLabel('Prepared report');
    await expect(report).toHaveValue(/Category: Usability/);
    await expect(report).toHaveValue(/Summary: The next activity was not clear\./);
    await expect(report).toHaveValue(/Build ID: /);
    await expect(report).toHaveValue(/Build ID: /);
    await expect(dialog.getByRole('button', { name: 'Copy report' })).toBeVisible();
    await expect(dialog.getByText(/Nothing is submitted or stored by the app/)).toBeVisible();
  });
});


test.describe('targeted misconception recommendation recalibration', () => {
  test('a mapped independent re-check clears only its hypothesis and changes the next student recommendation', async ({ page }) => {
    const learnerId = 'demo_mei_p3';
    const objectiveId = 'p3_equiv_fractions';
    const misconceptionCode = 'added_constant_to_frac';

    await page.goto('/');
    await page.evaluate(({ learnerId, objectiveId, misconceptionCode }) => {
      const key = 'mwa_sg_math_demo_state_v2';
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      if (!learner) throw new Error('Expected synthetic P3 learner was not found');
      state.selectedLearnerId = learnerId;
      learner.level = 'P3';
      learner.pathway = 'Core';
      learner.progress = {
        ...(learner.progress ?? {}),
        [objectiveId]: {
          objectiveId,
          status: 'evidence_gathering',
          attempts: 1,
          distinctEvidenceGroups: 1,
          guidedCorrect: 0,
          guidedTotal: 1,
          independentCorrect: 0,
          independentTotal: 0,
          transferCorrect: 0,
          transferTotal: 0,
          retentionCorrect: 0,
          retentionTotal: 0,
          skippedCount: 0,
          hintsUsed: 0,
          maxHintLevelUsed: 0,
          confidence: 'low',
          misconceptionTags: [misconceptionCode],
          criteria: {
            sufficientEvidence: false,
            independenceMet: false,
            varietyMet: false,
            coverageMet: false,
            consistencyMet: false,
            transferMet: false,
            noUnresolvedContradiction: false,
          },
          evidenceGroupIds: ['synthetic-seed-group'],
          hasHistoricalDemonstration: false,
          lastObservedAt: new Date().toISOString(),
          stateHistory: [],
          updatedAt: new Date().toISOString(),
          evidenceScore: 0,
        },
      };
      localStorage.setItem(key, JSON.stringify(state));
    }, { learnerId, objectiveId, misconceptionCode });
    await page.reload();

    await expect(page.getByText('Practise Equivalent Fractions', { exact: true })).toBeVisible();
    const initialRecommendationHeadline = await page.locator('main h1').first().innerText();

    let evaluationCalls = 0;
    const submittedCandidates = [];
    await page.route('**/api/question-bank/evaluate', async (route) => {
      const request = route.request().postDataJSON();
      evaluationCalls += 1;
      submittedCandidates.push(request.misconceptionCodesToRecheck ?? []);
      const isIndependentRecheck = evaluationCalls === 2;
      const returnsMatch = isIndependentRecheck &&
        (request.misconceptionCodesToRecheck ?? []).includes(misconceptionCode);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          outcome: 'correct',
          verified: true,
          score: 1,
          normalizedValue: request.rawInput,
          feedback: 'Correct — synthetic targeted re-check fixture.',
          misconceptionCode: '',
          resolvedMisconceptionIndexes: returnsMatch ? [0] : [],
          tutorNote: 'The synthetic response is recorded.',
          workingSummary: 'The task was checked using a deterministic test fixture.',
          keyTakeaway: 'A hypothesis changes only after an eligible independent re-check.',
          correctOptionId: null,
          evaluatorVersion: 'synthetic-misconception-recheck-v1',
          source: 'injected_store',
        }),
      });
    });

    await page.getByRole('navigation', { name: 'Workspace selector' })
      .getByRole('button', { name: 'Student', exact: true }).click();
    await page.getByRole('button', { name: 'Browse all P1–P6 topics' }).click();
    await page.getByRole('button', { name: 'P3', exact: true }).click();

    const topicHeading = page.getByRole('heading', { name: 'Equivalent Fractions', exact: true });
    await expect(topicHeading).toBeVisible();
    const topicCard = page.locator('div.shadow-card').filter({ has: topicHeading }).first();
    await topicCard.getByRole('button', { name: 'Open topic' }).click();
    await page.getByRole('button', { name: 'See worked example' }).click();
    const showNextStep = page.getByRole('button', { name: /Show step/ });
    while (await showNextStep.count()) await showNextStep.click();
    await page.getByRole('button', { name: 'Try guided practice' }).click();

    const answerAndSubmit = async () => {
      const form = page.locator('form:visible').first();
      await expect(form).toBeVisible();
      const numericInput = form.locator('#lesson-num-input:visible');
      const fractionNumerator = form.locator('#lesson-frac-num:visible');
      if (await numericInput.count()) {
        await numericInput.fill('6');
      } else if (await fractionNumerator.count()) {
        await fractionNumerator.fill('1');
        await form.locator('#lesson-frac-den:visible').fill('2');
      } else {
        const option = form.locator('button[type="button"]').filter({
          hasNotText: /Not sure yet|Clear|Show clue/,
        }).first();
        await expect(option).toBeVisible();
        await option.click();
      }
      await form.getByRole('button', { name: /Check answer|Submit answer/ }).click();
      await expect(form.getByText('Nice work! Your answer matches the mathematics step.')).toBeVisible();
    };

    await answerAndSubmit();
    const afterGuided = await page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId] ?? null;
    }, { learnerId, objectiveId });
    expect(afterGuided.misconceptionTags).toContain(misconceptionCode);
    expect(afterGuided.independentTotal).toBe(0);

    await page.locator('form:visible').getByRole('button', { name: 'Try on your own' }).click();
    await answerAndSubmit();

    await expect.poll(async () => page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId]?.misconceptionTags ?? [];
    }, { learnerId, objectiveId })).toEqual([]);

    const finalProgress = await page.evaluate(({ learnerId, objectiveId }) => {
      const state = JSON.parse(localStorage.getItem('mwa_sg_math_demo_state_v2') || '{}');
      const learner = state.learners?.find((item) => item.profileId === learnerId);
      return learner?.progress?.[objectiveId] ?? null;
    }, { learnerId, objectiveId });
    expect(finalProgress.independentTotal).toBeGreaterThan(0);
    expect(finalProgress.independentCorrect).toBeGreaterThan(0);
    expect(finalProgress.criteria.noUnresolvedContradiction).toBe(true);
    expect(evaluationCalls).toBe(2);
    expect(submittedCandidates[0]).toContain(misconceptionCode);
    expect(submittedCandidates[1]).toContain(misconceptionCode);

    await page.getByRole('button', { name: 'Back to home', exact: true }).click();
    await page.getByRole('tab', { name: 'Home', exact: true }).click();
    await expect(page.locator('main h1').first()).toBeVisible();
    const finalRecommendationHeadline = await page.locator('main h1').first().innerText();
    expect(finalRecommendationHeadline).not.toBe(initialRecommendationHeadline);
    await expect(page.getByText('Practise Equivalent Fractions', { exact: true })).toHaveCount(0);
  });
});
