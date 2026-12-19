const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const hookSource = readFileSync(
  path.join(__dirname, '../src/features/recommendations/hooks/useOccupationComparison.ts'),
  'utf8'
);
const compiledHook = ts.transpileModule(hookSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const localizeSource = readFileSync(
  path.join(__dirname, '../src/features/recommendations/utils/localizeRecommendationText.ts'),
  'utf8'
);
const compiledLocalize = ts.transpileModule(localizeSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const localizeRecommendationText = {};
vm.runInNewContext(compiledLocalize, { exports: localizeRecommendationText });

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeItem(occupationId) {
  return {
    occupationId,
    occupationCode: `OCC-${occupationId}`,
    occupationTitle: `Nghề ${occupationId}`,
    groupName: 'Công nghệ thông tin',
    finalScore: 80,
    scoreBreakdown: { skillMatchPct: 75, demandScore: 85, preferenceMatchPct: 90, formula: null },
    matchPercentage: 75,
    matchedSkills: [],
    missingEssentialSkills: [],
    missingOptionalSkills: [],
    lmi: null,
    salary: { entry: null, mid: null, currency: 'VND' },
  };
}

/**
 * Minimal deterministic React hook harness that separates render from
 * useEffect execution so tests can assert the synchronous render output
 * right after props change (before useEffect flushes).
 */
function createHookHarness(serviceOverrides = {}) {
  const states = [];
  const refs = [];
  const effects = [];
  const callbacks = [];
  let stateIndex = 0;
  let refIndex = 0;
  let effectIndex = 0;
  let callbackIndex = 0;
  let pendingEffects = [];

  const reactStub = {
    useState(initial) {
      const idx = stateIndex++;
      if (!(idx in states)) {
        states[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (next) => {
        states[idx] = typeof next === 'function' ? next(states[idx]) : next;
      };
      return [states[idx], setState];
    },
    useRef(initial) {
      const idx = refIndex++;
      if (!(idx in refs)) {
        refs[idx] = { current: initial };
      }
      return refs[idx];
    },
    useCallback(fn, deps) {
      const idx = callbackIndex++;
      const prev = callbacks[idx];
      if (!prev || !deps || prev.deps.length !== deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]))) {
        callbacks[idx] = { fn, deps };
      }
      return callbacks[idx].fn;
    },
    useEffect(fn, deps) {
      const idx = effectIndex++;
      const prev = effects[idx];
      const changed =
        !prev ||
        !deps ||
        prev.deps.length !== deps.length ||
        deps.some((d, i) => !Object.is(d, prev.deps[i]));
      if (changed) {
        pendingEffects.push({ idx, fn, deps });
      }
    },
  };

  const calls = [];
  const defaultCompare = async (ids, signal) => {
    calls.push({ ids, signal });
    return ids.map(makeItem);
  };

  const serviceStub = {
    COMPARE_MIN_OCCUPATIONS: 2,
    COMPARE_MAX_OCCUPATIONS: 4,
    extractRecommendationErrorMessage: (err, fallback) =>
      (err && err.response && err.response.data && err.response.data.message) || fallback,
    isCompareResourceNotFoundError: (err) => Boolean(err && err.response && err.response.status === 404),
    isInvalidParameterError: (err) =>
      Boolean(err && err.response && err.response.status === 400 && err.response.data?.error === 'INVALID_PARAMETER'),
    isNoSkillsDeclaredError: (err) =>
      Boolean(err && err.response && err.response.status === 400 && err.response.data?.error === 'NO_SKILLS_DECLARED'),
    isRequestAbortedError: (err) => Boolean(err && err.name === 'AbortError'),
    recommendationService: {
      compareOccupations: serviceOverrides.compareOccupations || defaultCompare,
    },
  };

  const exported = {};
  vm.runInNewContext(compiledHook, {
    exports: exported,
    AbortController,
    require: (name) => {
      if (name === 'react') return reactStub;
      if (name === '../services/recommendationService') return serviceStub;
      if (name === '../utils/localizeRecommendationText') return localizeRecommendationText;
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  function render(ids) {
    stateIndex = 0;
    refIndex = 0;
    effectIndex = 0;
    callbackIndex = 0;
    return exported.useOccupationComparison(ids);
  }

  function flushEffects() {
    const queue = pendingEffects;
    pendingEffects = [];
    for (const item of queue) {
      const prev = effects[item.idx];
      if (prev && typeof prev.cleanup === 'function') {
        prev.cleanup();
      }
      const cleanup = item.fn();
      effects[item.idx] = { deps: item.deps, cleanup };
    }
  }

  async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
  }

  return { render, flushEffects, flushMicrotasks, calls };
}

test('changing idsKey never exposes stale comparison data before useEffect runs', async () => {
  const firstRequest = createDeferred();
  const secondRequest = createDeferred();
  const signals = [];

  const harness = createHookHarness({
    compareOccupations: (ids, signal) => {
      signals.push({ ids, signal });
      return signals.length === 1 ? firstRequest.promise : secondRequest.promise;
    },
  });

  // Initial render for [1, 2]
  let view = harness.render([1, 2]);
  assert.equal(view.comparison, null);
  assert.equal(view.isLoading, true);
  harness.flushEffects();

  firstRequest.resolve([makeItem(1), makeItem(2)]);
  await harness.flushMicrotasks();

  view = harness.render([1, 2]);
  assert.equal(view.isLoading, false);
  assert.deepEqual(view.comparison.map((item) => item.occupationId), [1, 2]);

  // Selection changes to [1, 3]: BEFORE flushEffects() runs, stale [1, 2] must NOT appear.
  view = harness.render([1, 3]);
  assert.equal(view.comparison, null, 'stale comparison data leaked before useEffect');
  assert.equal(view.isLoading, true, 'should immediately report loading for the new valid selection');
  assert.equal(view.error, null);

  // Flush effects: previous signal is aborted and second request starts.
  harness.flushEffects();
  assert.equal(signals.length, 2);
  assert.equal(signals[0].signal.aborted, true, 'in-flight request for previous selection must abort');
  assert.deepEqual(Array.from(signals[1].ids), [1, 3]);

  secondRequest.resolve([makeItem(1), makeItem(3)]);
  await harness.flushMicrotasks();

  view = harness.render([1, 3]);
  assert.equal(view.isLoading, false);
  assert.deepEqual(view.comparison.map((item) => item.occupationId), [1, 3]);

  // Dropping below 2 selections immediately clears stale data and sets isLoading=false before useEffect.
  view = harness.render([1]);
  assert.equal(view.comparison, null);
  assert.equal(view.isLoading, false);
  harness.flushEffects();
  assert.equal(signals.length, 2, 'incomplete selection must not call compare API');
});

test('changing idsKey clears stale API errors synchronously and ignores late responses', async () => {
  const firstRequest = createDeferred();
  const secondRequest = createDeferred();
  let callCount = 0;

  const harness = createHookHarness({
    compareOccupations: () => {
      callCount++;
      return callCount === 1 ? firstRequest.promise : secondRequest.promise;
    },
  });

  // Render [1, 999] and simulate 404 RESOURCE_NOT_FOUND
  harness.render([1, 999]);
  harness.flushEffects();
  firstRequest.reject({
    response: { status: 404, data: { error: 'RESOURCE_NOT_FOUND', message: 'Không tìm thấy nghề 999' } },
  });
  await harness.flushMicrotasks();

  let view = harness.render([1, 999]);
  assert.equal(view.isNotFound, true);
  assert.equal(view.notFoundMessage, 'Không tìm thấy nghề 999');

  // Switch to [1, 2]: stale 404 must not flash before useEffect runs.
  view = harness.render([1, 2]);
  assert.equal(view.isNotFound, false);
  assert.equal(view.notFoundMessage, null);
  assert.equal(view.isLoading, true);

  harness.flushEffects();
  secondRequest.resolve([makeItem(1), makeItem(2)]);
  await harness.flushMicrotasks();

  view = harness.render([1, 2]);
  assert.equal(view.isLoading, false);
  assert.equal(view.isNotFound, false);
  assert.deepEqual(view.comparison.map((item) => item.occupationId), [1, 2]);
});

test('late resolution from an aborted request never overwrites a newer selection', async () => {
  const firstRequest = createDeferred();
  const secondRequest = createDeferred();
  let callCount = 0;

  const harness = createHookHarness({
    compareOccupations: () => {
      callCount++;
      return callCount === 1 ? firstRequest.promise : secondRequest.promise;
    },
  });

  harness.render([1, 2]);
  harness.flushEffects();

  // Rapidly switch to [2, 3] before [1, 2] resolves
  harness.render([2, 3]);
  harness.flushEffects();

  // Even if [1, 2] resolves now, it must be ignored
  firstRequest.resolve([makeItem(1), makeItem(2)]);
  await harness.flushMicrotasks();

  let view = harness.render([2, 3]);
  assert.equal(view.comparison, null);
  assert.equal(view.isLoading, true);

  secondRequest.resolve([makeItem(2), makeItem(3)]);
  await harness.flushMicrotasks();

  view = harness.render([2, 3]);
  assert.equal(view.isLoading, false);
  assert.deepEqual(view.comparison.map((item) => item.occupationId), [2, 3]);
});

test('NO_SKILLS_DECLARED error from compare API is localized to Vietnamese', async () => {
  const request = createDeferred();
  const harness = createHookHarness({
    compareOccupations: () => request.promise,
  });

  harness.render([1, 2]);
  harness.flushEffects();
  request.reject({
    response: {
      status: 400,
      data: {
        error: 'NO_SKILLS_DECLARED',
        message: 'Please add at least one skill to your profile before comparing occupations.',
      },
    },
  });
  await harness.flushMicrotasks();

  const view = harness.render([1, 2]);
  assert.equal(view.isLoading, false);
  assert.equal(view.isNoSkillsError, true);
  assert.equal(view.noSkillsMessage, localizeRecommendationText.DEFAULT_NO_SKILLS_VI_MESSAGE);
});
