import { test, expect } from '@playwright/test';

test.describe('Onyx Marbles Web Smoke Test', () => {
  test('should load the login screen', async ({ page }) => {
    // Navigate to the web dev server
    await page.goto('http://localhost:8085');

    // Check for the main title
    const title = page.locator('text=Onyx Marbles');
    await expect(title).toBeVisible({ timeout: 15000 });

    // Check for the sign in button
    const signInButton = page.locator('text=SIGN IN');
    await expect(signInButton).toBeVisible();
    
    // Check for the "Enter your workspace" subtitle
    const subtitle = page.locator('text=ENTER YOUR WORKSPACE');
    await expect(subtitle).toBeVisible();
  });
});
