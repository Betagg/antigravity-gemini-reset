export function createAdViewability(options: {
  day: () => string;
  emit: (reason: string) => void;
  schedule?: (callback: () => void, milliseconds: number) => ReturnType<typeof setTimeout>;
  cancel?: (timer: ReturnType<typeof setTimeout>) => void;
}): {
  intersection(value: boolean): void;
  visibility(value: boolean): void;
  refresh(): void;
  click(): void;
  dispose(): void;
};
