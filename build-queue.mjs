// TwinStudio build queue. Model builds, refinements and requests from the change box take a build slot; when more are started than
// Settings → Builds → Builds at once allows, the rest wait their turn in the order they were started, and each
// can be canceled while it waits. Automatic starters, comparisons and website studies do not take a slot.
// Plain JavaScript, so it can be tested without Electron.

export const parallelLimit = Object.freeze({ min: 1, max: 4 });
// What a job does: a build, a refinement, a change asked for on the project page (Change it), or a question (Just ask).
export const jobKinds = Object.freeze(['build', 'refine', 'change', 'ask']);
export const isParallelBuilds = (value) => Number.isInteger(value) && value >= parallelLimit.min && value <= parallelLimit.max;

export function createBuildQueue({ limit = () => 1, onChange = () => {} } = {}) {
  const jobs = []; // running and waiting, in the order they were started
  const current = () => {
    const value = Number(limit());
    return isParallelBuilds(value) ? value : 1;
  };

  // What the window may see: project id, kind, name, state and, for a waiting job, how many wait before it.
  function snapshot() {
    let ahead = 0;
    return jobs.map((job) => ({
      id: job.id, kind: job.kind, name: job.name, state: job.state,
      ...(job.state === 'waiting' ? { ahead: ahead++ } : {}),
    }));
  }
  const changed = () => { try { onChange(snapshot()); } catch {} };

  function pump() {
    let running = jobs.filter((job) => job.state === 'running').length;
    for (const job of jobs) {
      if (running >= current()) break;
      if (job.state !== 'waiting') continue;
      job.state = 'running';
      running++;
      job.start();
    }
  }

  // Adds a job for a project. job.ready resolves when it has a slot, and rejects if it is canceled while waiting.
  function enter(id, kind, name) {
    if (jobs.some((job) => job.id === id)) throw new Error('This project is already building or waiting to build.');
    const job = { id, kind: jobKinds.includes(kind) ? kind : 'build', name: String(name ?? '').slice(0, 100), state: 'waiting', controller: new AbortController() };
    job.ready = new Promise((resolve, reject) => { job.start = resolve; job.fail = reject; });
    job.ready.catch(() => {});
    jobs.push(job);
    pump();
    changed();
    return job;
  }

  // A finished, failed or canceled job frees its slot; the next waiting job starts.
  function leave(job) {
    const index = jobs.indexOf(job);
    if (index === -1) return;
    jobs.splice(index, 1);
    pump();
    changed();
  }

  // Cancels the job of one project, or every job when no id is given. A waiting job leaves the queue at once.
  function cancel(id) {
    let found = false;
    for (const job of [...jobs]) {
      if (id !== undefined && job.id !== id) continue;
      found = true;
      job.controller.abort();
      if (job.state === 'waiting') {
        jobs.splice(jobs.indexOf(job), 1);
        job.fail(new Error('Build canceled.'));
      }
    }
    if (found) { pump(); changed(); }
    return found;
  }

  return {
    enter, leave, cancel, snapshot,
    has: (id) => jobs.some((job) => job.id === id),
    // Called when the limit changes, so waiting jobs can start at once.
    update: () => { pump(); changed(); },
  };
}
