// Structural completeness, independent of old eligibility/test allowlists.
export function completeDefinition(v) {
  return !!v && [v.model,v.variant,v.config,v.inventoryType].every(n=>Number.isInteger(n)&&n>0&&n<=0xffffffff)
    && Array.isArray(v.parts) && v.parts.length>0 && v.parts.length<=512
    && v.parts.every(n=>Number.isInteger(n)&&n>0&&n<=0xffffffff&&n!==0x41c9fac3);
}
