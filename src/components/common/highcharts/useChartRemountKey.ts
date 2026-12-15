import { useState } from "react";

interface RemountState {
  values: readonly unknown[];
  serialized?: string;
  key: number;
}

const sameValues = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

/**
 * Number to use as a chart `key`: bumps only when the values change in
 * content. Identity is checked first, so values are serialized for the deep
 * comparison only on renders where a reference actually changed.
 */
const useChartRemountKey = (...values: unknown[]): number => {
  const [state, setState] = useState<RemountState>({ values, key: 0 });

  if (!sameValues(state.values, values)) {
    const previous = state.serialized ?? JSON.stringify(state.values);
    const next = JSON.stringify(values);
    // Equal content with new references changes nothing, so unstable inputs
    // cost a serialization per render but never loop.
    if (previous !== next) {
      setState({ values, serialized: next, key: state.key + 1 });
    }
  }

  return state.key;
};

export default useChartRemountKey;
