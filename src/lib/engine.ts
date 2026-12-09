import { actionTypeName, runAction } from './actions';
import { checkConditions, localDateString } from './conditions';
import { addLog, appendLogResults, claimEvent, getSettings, getZone, inCooldown, markRun, newId, setLastRunDate } from './storage';
import type { ActionResult, LogEntry, TriggerKind, Zone } from './types';
import { t } from '../i18n';

/**
 * Runs the rule of a place for an arrive/leave event and writes the activity log.
 * `test` skips days/hours/pause (used by the "Test now" button) and lets the
 * first one-tap action open right away, since the app is in front.
 */
export async function handleZoneEvent(zoneOrId: Zone | string, trigger: TriggerKind, test = false) {
  const zone = typeof zoneOrId === 'string' ? getZone(zoneOrId) : zoneOrId;
  if (!zone) return;
  const rule = trigger === 'enter' ? zone.onEnter : zone.onExit;
  if (!test && (!zone.enabled || !rule.enabled || rule.actions.length === 0)) return;
  if (!test && !claimEvent(zone.id, trigger)) return;

  const entry: LogEntry = {
    id: newId(),
    time: Date.now(),
    zoneId: zone.id,
    zoneName: zone.name,
    trigger,
    results: [],
  };

  if (!test) {
    const reason = getSettings().paused
      ? t('skipPaused')
      : (checkConditions(rule.conditions, zone.id, trigger) ?? (inCooldown(zone.id, trigger) ? t('skipCooldown') : null));
    if (reason) {
      addLog({ ...entry, skippedReason: reason });
      return;
    }
    setLastRunDate(zone.id, trigger, localDateString());
    markRun(zone.id, trigger);
  }

  addLog(entry);
  const interactive = test ? { used: false } : undefined;
  let count = 0;
  for (const action of rule.actions) {
    let results: ActionResult[];
    try {
      results = await runAction(action, {
        zone: zone.name,
        trigger,
        logId: entry.id,
        baseIndex: count,
        interactive,
      });
    } catch (e) {
      // One broken action must never stop the others.
      results = [{ type: action.type, label: actionTypeName(action.type), status: 'failed', detail: e instanceof Error ? e.message : String(e) }];
    }
    appendLogResults(entry.id, results);
    count += results.length;
  }
}
