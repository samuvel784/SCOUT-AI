export function logReq(ctx: string, details?: object): void {
  console.log(`[chat:req] ${ctx}`, details ? JSON.stringify(details) : '');
}

export function logOk(ctx: string, details?: object): void {
  console.log(`[chat:ok] ${ctx}`, details ? JSON.stringify(details) : '');
}

export function logWarn(ctx: string, details?: object): void {
  console.warn(`[chat:warn] ${ctx}`, details ? JSON.stringify(details) : '');
}

export function logErr(ctx: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  console.error(`[chat:err] ${ctx}: ${msg}`);
  if (stack) console.error(`[chat:err] Stack:`, stack);
}
