/** Bundlers replace `process.env.NEXT_PUBLIC_X` with whatever was set on the computer that ran the build. Asking by name reads the hosting setting instead. */
export const runtimeEnv = (key: string) => process.env[key]?.trim() || undefined;
