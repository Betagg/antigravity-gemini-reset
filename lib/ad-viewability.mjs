/** A visible impression requires >=50% of the ad for one uninterrupted second. */
export function createAdViewability({ day, emit, schedule = setTimeout, cancel = clearTimeout }) {
  let inView = false, visible = true, disposed = false, timer = null, seenDay = null;
  function clear() { if (timer !== null) cancel(timer); timer = null; }
  function record(reason) {
    if (disposed || seenDay === day()) return;
    seenDay = day();
    clear();
    emit(reason);
  }
  function refresh() {
    if (disposed || !inView || !visible || seenDay === day()) { clear(); return; }
    if (timer === null) timer = schedule(() => {
      timer = null;
      if (inView && visible && !disposed) record('50pct_1s');
    }, 1000);
  }
  return {
    intersection(value) { inView = value; refresh(); },
    visibility(value) { visible = value; refresh(); },
    refresh,
    click() { record('click'); },
    dispose() { disposed = true; clear(); },
  };
}
