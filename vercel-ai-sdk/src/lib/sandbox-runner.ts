'use server';

type SandboxResult =
  | { success: true; result: unknown }
  | { success: false; error: string; stack?: string };

export async function runUserCode(code: string, inputData: any): Promise<SandboxResult> {
  console.log("runUserCode triggered code:", code);

  try {
    const records = Array.isArray(inputData)
      ? inputData
      : Array.isArray(inputData?.data)
        ? inputData.data
        : Array.isArray(inputData?.rows)
          ? inputData.rows
          : [];

    const safeHelpers = {
      multiply: (a: number, b: number) => a * b,
      add: (a: number, b: number) => a + b,
      subtract: (a: number, b: number) => a - b,
      divide: (a: number, b: number) => (b !== 0 ? a / b : 0),
      sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
      average: (arr: number[]) =>
        arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0,
      max: (arr: number[]) => Math.max(...arr),
      min: (arr: number[]) => Math.min(...arr),
      sortBy: (arr: any[], key: string, desc = false) =>
        [...arr].sort((a, b) => {
          const aVal = Number(a?.[key] ?? 0);
          const bVal = Number(b?.[key] ?? 0);
          return desc ? bVal - aVal : aVal - bVal;
        }),
      groupBy: (arr: any[], key: string) =>
        arr.reduce((groups: Record<string, any[]>, item) => {
          const groupKey = String(item?.[key] ?? "");
          if (!groups[groupKey]) groups[groupKey] = [];
          groups[groupKey].push(item);
          return groups;
        }, {}),
      formatDate: (date: string | Date) => new Date(date).toLocaleDateString(),
      daysBetween: (date1: string | Date, date2: string | Date) => {
        const d1 = new Date(date1);
        const d2 = new Date(date2);
        return Math.abs((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
      },
      Math,
      Date,
      JSON,
      console: {
        log: (...args: any[]) => console.log("[SANDBOX]", ...args),
        error: (...args: any[]) => console.error("[SANDBOX]", ...args),
      },
    };

    const asyncFunction = new Function(
      "helpers",
      "input",
      "data",
      "records",
      "items",
      `
      return (async () => {
        try {
          const {
            multiply, add, subtract, divide, sum, average, max, min, sortBy, groupBy,
            formatDate, daysBetween, Math, Date, JSON, console
          } = helpers;

          ${code}
        } catch (error) {
          throw new Error(\`Code execution failed: \${error instanceof Error ? error.message : String(error)}\`);
        }
      })();
      `,
    );

    const executionPromise = asyncFunction(
      safeHelpers,
      inputData,
      inputData,
      records,
      records,
    );

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Execution timeout (5 seconds)")), 5000),
    );

    const result = await Promise.race([executionPromise, timeoutPromise]);

    return { success: true, result };
  } catch (err: any) {
    console.error("Sandbox execution error:", err);
    return {
      success: false,
      error: err?.message ?? "Unknown sandbox execution error",
      stack: err?.stack,
    };
  }
}
