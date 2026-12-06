import { describe, expect, it } from 'vitest';
import { resetChrome } from '../test/setup';
import { FRAME_RULE_ID, frameRule, liftFraming } from './frames';

describe('frames', () => {
  it('lifts X-Frame-Options only on our sites, only for frames outside any tab', () => {
    const rule = frameRule('production');
    expect(rule.action.responseHeaders).toEqual([
      { header: 'x-frame-options', operation: 'remove' },
    ]);
    expect(rule.condition.tabIds).toEqual([-1]);
    expect(rule.condition.resourceTypes).toEqual(['sub_frame']);
    expect(rule.condition.requestDomains).toContain('www.liveplanner.app');
    expect(rule.condition.requestDomains).toHaveLength(7);
    expect(frameRule('development').condition.requestDomains).toContain('localhost');
  });

  it('installs the rule as a session rule, replacing any before it', async () => {
    const stub = resetChrome();
    await liftFraming('production');
    expect(stub.declarativeNetRequest.updateSessionRules).toHaveBeenCalledWith({
      removeRuleIds: [FRAME_RULE_ID],
      addRules: [frameRule('production')],
    });
  });
});
