import { test, expect } from "@playwright/test";

const unique = `e2e-${Date.now()}`;
const email = `${unique}@test.dev`;
const password = "Password123!";

test("user can register, post, and log out", async ({ page }) => {
  await page.goto("/register");

  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByLabel(/name/i).fill(`E2E ${unique}`);
  await page.getByRole("button", { name: /sign up|create account|register/i }).click();

  await expect(page).toHaveURL(/\/home/, { timeout: 15_000 });
  await expect(page.getByText(/home/i).first()).toBeVisible();

  const content = `Hello from the e2e suite ${unique}`;
  const composer = page.getByPlaceholder(/what.*happening|what.*going|write.*post|share/i).first();
  await composer.fill(content);
  await page.getByRole("button", { name: /post/i }).first().click();

  await expect(page.getByText(content).first()).toBeVisible({ timeout: 10_000 });

  await page.goto("/logout");
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
});
