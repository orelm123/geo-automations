import { runAction } from './actions';
import { checkConditions, localDateString } from './conditions';
import { addLog, getZone, newId, setLastRunDate, updateLogResult } from './storage';
import type { ActionResult, LogEntry, TriggerKind, Zone } from './types';

/**
 * Runs the rule of a zone for an arrive/leave event and writes the activity log.
 * `force` skips conditions (used by the "Test now" button).
 */
export async function handleZoneEvent(zoneOrId: Zone | string, trigger: TriggerKind, force = false) {
  const zone = typeof zoneOrId === 'string' ? getZone(zoneOrId) : zoneOrId;
  if (!zone) return;
  const rule = trigger === 'enter' ? zone.onEnter : zone.onExit;
  if (!force && (!zone.enabled || !rule.enabled || rule.actions.length === 0)) return;

  const entry: LogEntry = {
    id: newId(),
    time: Date.now(),
    zoneId: zone.id,
    zoneName: zone.name,
    trigger,
    results: rule.actions.map<ActionResult>((a) => ({ type: a.type, label: '', status: 'skipped' })),
  };

  const reason = force ? null : checkConditions(rule.conditions, zone.id, trigger);
  if (reason) {
    addLog({ ...entry, skippedReason: reason, results: [] });
    return;
  }

  if (!force) setLastRunDate(zone.id, trigger, localDateString());
  addLog(entry);

  const interactive = force ? { used: false } : undefined;
  for (let i = 0; i < rule.actions.length; i++) {
    const result = await runAction(rule.actions[i], {
      zone: zone.name,
      trigger,
      logId: entry.id,
      resultIndex: i,
      interactive,
    });
    updateLogResult(entry.id, i, result);
  }
}
