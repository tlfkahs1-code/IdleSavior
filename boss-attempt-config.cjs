'use strict';

// Phase 1/2 test values, NOT final gameplay/balance settings.
// Existing world boss definitions, difficulty gates and combat numbers are reused.
module.exports=Object.freeze({
 version:1,temporary:true,
 heartbeatIntervalMs:1000,
 connectedWindowMs:1500,
 timeoutMs:10000,
 sweepIntervalMs:1000,
 tickMs:1000,
 eventLimit:6,
 // Temporary visual/mechanics verification only; not final combat balance.
 // The previous 60-cycle preview ended in roughly six seconds for a geared
 // late-game party because a single existing active skill can hit for dozens
 // of basic attacks. Raise the preview factor so late-game builds can observe
 // both warning windows; this remains temporary test tuning, not final balance.
 previewPartyAttackCycles:180,
 rewardsConnected:false,
 patterns:Object.freeze({
  firstWarningAtMs:4000,restMs:4000,
  A:Object.freeze({warningMs:6000,damageMultiplier:1.5,guardDamageMultiplier:.5}),
  B:Object.freeze({warningMs:6000,damageMultiplier:2,stunMs:3000,interruptCondition:'boss_hit_or_bind'})
 })
});
