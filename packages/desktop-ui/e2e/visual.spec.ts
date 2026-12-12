import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { frames, openStory, SKINS } from '../../theme/e2e/storybook';

// Every desktop-ui story on every skin (light), and each component's main story in dark.
// Reduced motion: the coach mark, modal sheet and inspector use their reduced-motion paths.
test.use({ reducedMotion: 'reduce', viewport: { width: 1000, height: 700 } });

/**
 * Story ids by component (`<group>-<component>` → its stories, in file order), read from the built
 * Storybook's index, so a new story gets its screenshots without being listed here.
 */
function builtStories(): Map<string, string[]> {
  const index = resolve(__dirname, '../../../dist/storybook/desktop-ui/index.json');
  if (!existsSync(index)) throw new Error(`${index} is missing: run "ng run desktop-ui:build-storybook" first.`);
  const { entries } = JSON.parse(readFileSync(index, 'utf8')) as {
    entries: Record<string, { id: string; type: string }>;
  };
  const stories = new Map<string, string[]>();
  for (const { id, type } of Object.values(entries)) {
    if (type !== 'story') continue;
    const [component, story] = id.replace(/^desktop-ui-/, '').split('--');
    stories.set(component, [...(stories.get(component) ?? []), story]);
  }
  return stories;
}

/** Opens what a story only shows after a click or a hover. */
async function act(page: Page, id: string): Promise<void> {
  if (id.startsWith('patterns-alert--')) {
    await page.locator('#storybook-root button').first().click();
    await page.getByRole('alertdialog').waitFor();
  }
  if (id === 'controls-tooltip--default') {
    await page.getByRole('button', { name: 'Refresh' }).hover();
    await page.locator('[data-slot="sn-tooltip"]').waitFor();
  }
}

/** Waits for the stories that place an overlay after the first render. */
async function settle(page: Page, id: string): Promise<void> {
  if (id.startsWith('patterns-coach-mark--') && !id.endsWith('--toggle')) {
    await page.locator('sn-coach-mark[data-placed]').first().waitFor();
  }
  if (id === 'patterns-modal-sheet--open-on-load' || id === 'patterns-assistant--in-a-sheet') {
    await page.locator('[data-slot="sn-modal-sheet-panel"]').waitFor();
  }
  if (id === 'window-menubar--open-menu' || id === 'window-menubar--context-menu') {
    await page.locator('.cdk-overlay-container [data-slot="dropdown-menu"]').waitFor();
  }
  await frames(page);
}

for (const skin of SKINS) {
  test.describe(`desktop-ui · ${skin}`, () => {
    for (const [component, stories] of builtStories()) {
      for (const story of stories) {
        const id = `${component}--${story}`;
        const themes = story === stories[0] ? ['light', 'dark'] : ['light'];
        for (const theme of themes) {
          test(`${id} · ${theme}`, async ({ page }) => {
            await openStory(page, `desktop-ui-${id}`, { skin, theme });
            await act(page, id);
            await settle(page, id);
            await expect(page).toHaveScreenshot(`${skin}-${id}-${theme}.png`);
          });
        }
      }
    }
  });
}
