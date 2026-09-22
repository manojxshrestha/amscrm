import { expect, test } from "@playwright/test";

const EMAIL = process.env.E2E_EMAIL ?? "admin@amsbox.local";
const PASSWORD = process.env.E2E_PASSWORD ?? "ChangeMe123!";

test.describe("smoke", () => {
  test("health endpoint is ok", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.success ?? body.status).toBeTruthy();
  });

  test("unauthenticated API returns 401", async ({ request }) => {
    const res = await request.get("/api/leads");
    expect(res.status()).toBe(401);
  });

  test("unauthenticated page redirects to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login shows form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("invalid credentials rejected", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("admin@amsbox.local");
    await page.getByLabel(/password/i).fill("WrongPassword1!");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("valid login reaches dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(EMAIL);
    await page.getByLabel(/password/i).fill(PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
  });

  test("settings page loads for admin", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(EMAIL);
    await page.getByLabel(/password/i).fill(PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: /settings/i })).toBeVisible();
  });
});
